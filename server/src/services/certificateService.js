const S = require('../config/symposium');
const { Certificate, Registration, ParticipationStatus, Student, Event } = require('../models');
const { AppError, isDuplicateKey } = require('../utils/helpers');
const { newCertificateId } = require('../utils/ids');
const { renderCertificate } = require('./certificatePdf');
const { sendMail } = require('./mailer');
const { certificateEmail } = require('./emailTemplates');

const LOCK_MS = 5 * 60 * 1000;

async function loadCompletedRegistration(registrationId) {
  const reg = await Registration.findById(registrationId).populate('student').populate('event');
  if (!reg) throw new AppError(404, 'Registration not found.');
  const p = await ParticipationStatus.findOne({ registration: reg._id });
  // Certificates exist only for participation an admin has confirmed as completed.
  if (!p || p.status !== 'completed') {
    throw new AppError(409, 'A certificate can only be issued after the participation is marked Completed.');
  }
  return reg;
}

/** Creates the certificate record once. Calling again returns the existing one (no duplicates). */
async function ensureCertificate(registrationId, adminId) {
  const reg = await loadCompletedRegistration(registrationId);
  const found = await Certificate.findOne({ registration: reg._id });
  if (found) return { certificate: found, created: false };

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const cert = await Certificate.create({
        registration: reg._id,
        student: reg.student._id,
        event: reg.event._id,
        certificateId: newCertificateId(),
        snapshot: {
          studentName: reg.student.name,
          college: reg.student.college,
          eventName: reg.event.name,
          symposiumDate: S.dateLong,
        },
        generatedBy: adminId,
        email: { status: 'pending', to: reg.student.email },
      });
      return { certificate: cert, created: true };
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
      const again = await Certificate.findOne({ registration: reg._id });
      if (again) return { certificate: again, created: false }; // another request won the race
      // otherwise the certificateId collided: loop and pick a new one
    }
  }
  throw new AppError(500, 'Could not create the certificate. Please try again.');
}

function pdfFor(cert) {
  return renderCertificate({ certificateId: cert.certificateId, ...cert.snapshot });
}

/**
 * Emails the certificate. Atomically "claims" the send so two clicks / two servers cannot email twice.
 * force=true is used only by the explicit Resend action.
 */
async function sendCertificate(certId, { force = false } = {}) {
  const now = new Date();
  const staleLock = new Date(now.getTime() - LOCK_MS);
  const claimable = force
    ? { $or: [{ 'email.status': { $ne: 'sending' } }, { 'email.lockedAt': { $lt: staleLock } }] }
    : { $or: [{ 'email.status': { $in: ['pending', 'failed'] } }, { 'email.status': 'sending', 'email.lockedAt': { $lt: staleLock } }] };

  const wasSent = force ? await Certificate.findById(certId).select('email.status') : null;
  const update = { $set: { 'email.status': 'sending', 'email.lockedAt': now }, $inc: { 'email.attempts': 1 } };
  if (force && wasSent && wasSent.email.status === 'sent') update.$inc['email.resendCount'] = 1;

  const cert = await Certificate.findOneAndUpdate({ _id: certId, ...claimable }, update, { new: true });
  if (!cert) {
    const current = await Certificate.findById(certId);
    if (!current) throw new AppError(404, 'Certificate not found.');
    return { certificate: current, sent: false, skipped: true };
  }

  try {
    const student = await Student.findById(cert.student);
    const to = student ? student.email : cert.email.to;
    const pdf = await pdfFor(cert);
    const mail = certificateEmail({ studentName: cert.snapshot.studentName, eventName: cert.snapshot.eventName, certificateId: cert.certificateId });
    await sendMail({
      to,
      ...mail,
      attachments: [{ filename: `MindMerge2K27-Certificate-${cert.certificateId}.pdf`, content: pdf, contentType: 'application/pdf' }],
    });
    const done = await Certificate.findByIdAndUpdate(
      cert._id,
      { $set: { 'email.status': 'sent', 'email.sentAt': new Date(), 'email.to': to, 'email.lastError': null }, $unset: { 'email.lockedAt': '' } },
      { new: true }
    );
    return { certificate: done, sent: true };
  } catch (err) {
    console.error('[email] certificate failed:', err.message);
    const failed = await Certificate.findByIdAndUpdate(
      cert._id,
      { $set: { 'email.status': 'failed', 'email.lastError': String(err.message).slice(0, 300) }, $unset: { 'email.lockedAt': '' } },
      { new: true }
    );
    return { certificate: failed, sent: false, error: err.message };
  }
}

/** Generate (if needed) and email (if not already emailed). Safe to call repeatedly. */
async function issueAndSend(registrationId, adminId) {
  const { certificate, created } = await ensureCertificate(registrationId, adminId);
  if (certificate.email.status === 'sent') return { certificate, created, sent: false, skipped: true };
  const result = await sendCertificate(certificate._id);
  return { ...result, created };
}

async function resend(certId) {
  const cert = await Certificate.findById(certId);
  if (!cert) throw new AppError(404, 'Certificate not found.');
  await loadCompletedRegistration(cert.registration); // still must be Completed
  return sendCertificate(certId, { force: true });
}

async function getPdf(certId) {
  const cert = await Certificate.findById(certId);
  if (!cert) throw new AppError(404, 'Certificate not found.');
  await loadCompletedRegistration(cert.registration);
  return { cert, pdf: await pdfFor(cert) };
}

module.exports = { ensureCertificate, sendCertificate, issueAndSend, resend, getPdf };
