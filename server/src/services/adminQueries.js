const S = require('../config/symposium');
const { Student, Payment, Event, Registration, ParticipationStatus, Certificate } = require('../models');
const { escapeRegex } = require('../utils/helpers');
const { toCanonicalPaymentStatus } = require('./paymentService');

/** Resolves list filters into a Registration query. Joins are done with $in lookups (works on Atlas and any Mongo-compatible DB). */
async function buildRegistrationFilter(q) {
  const filter = {};
  const studentFilter = {};
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    studentFilter.$or = [{ name: rx }, { rollNumber: rx }, { email: rx }, { mobileNumber: rx }, { department: rx }];
  }
  if (q.college) studentFilter.collegeKey = Student.collegeKeyOf(q.college);
  if (q.level) studentFilter.level = q.level;
  if (q.payment) {
    if (q.payment === 'APPROVED' || q.payment === 'verified') {
      studentFilter['payment.status'] = { $in: ['APPROVED', 'verified'] };
    } else if (q.payment === 'REJECTED' || q.payment === 'rejected') {
      studentFilter['payment.status'] = { $in: ['REJECTED', 'rejected'] };
    } else {
      studentFilter['payment.status'] = { $in: ['MANUAL REVIEW', 'PENDING', 'pending', 'PENDING_VERIFICATION'] };
    }
  }
  if (Object.keys(studentFilter).length) {
    const ids = await Student.find(studentFilter).distinct('_id');
    filter.student = { $in: ids };
  }
  if (q.event) filter.event = q.event;

  const idSets = [];
  if (q.status) idSets.push(await ParticipationStatus.find({ status: q.status }).distinct('registration'));
  if (q.certificate) {
    if (q.certificate === 'none') {
      const withCert = await Certificate.find({}).distinct('registration');
      idSets.push({ not: withCert });
    } else {
      idSets.push(await Certificate.find({ 'email.status': q.certificate }).distinct('registration'));
    }
  }
  const inIds = [];
  const ninIds = [];
  idSets.forEach((s) => (Array.isArray(s) ? inIds.push(s) : ninIds.push(s.not)));
  if (inIds.length || ninIds.length) {
    const cond = {};
    if (inIds.length) {
      const strs = inIds.map((a) => new Set(a.map(String)));
      const inter = [...strs[0]].filter((id) => strs.every((s) => s.has(id)));
      cond.$in = inter;
    }
    if (ninIds.length) cond.$nin = ninIds.flat();
    filter._id = cond;
  }
  return filter;
}

/** Attaches participation, certificate and payment verification record to each registration. */
async function hydrate(regs) {
  const ids = regs.map((r) => r._id);
  const studentIds = [...new Set(regs.map((r) => r.student && String(r.student._id)).filter(Boolean))];
  const [parts, certs, payments] = await Promise.all([
    ParticipationStatus.find({ registration: { $in: ids } }),
    Certificate.find({ registration: { $in: ids } }),
    Payment.find({ student: { $in: studentIds } }).populate('verifiedBy', 'adminId name email'),
  ]);
  const pMap = new Map(parts.map((p) => [String(p.registration), p]));
  const cMap = new Map(certs.map((c) => [String(c.registration), c]));
  const payMap = new Map(payments.map((p) => [String(p.student), p]));

  return regs.map((r) => {
    const p = pMap.get(String(r._id));
    const c = cMap.get(String(r._id));
    const pay = r.student ? payMap.get(String(r.student._id)) : null;

    return {
      id: r._id,
      registrationId: r.registrationId,
      registeredAt: r.createdAt,
      confirmationEmail: r.confirmationEmail ? r.confirmationEmail.status : 'pending',
      student: r.student && {
        id: r.student._id,
        name: r.student.name,
        rollNumber: r.student.rollNumber,
        mobileNumber: r.student.mobileNumber || '',
        college: r.student.college,
        department: r.student.department || '',
        yearOfStudy: r.student.yearOfStudy || '',
        email: r.student.email,
        level: r.student.level,
        payment: r.student.payment,
      },
      paymentRecord: pay
        ? {
            id: pay._id,
            paymentId: pay.paymentId,
            category: pay.category,
            expectedAmount: pay.expectedAmount ?? pay.amount,
            amount: pay.amount,
            submittedUtr: pay.submittedUtr || pay.transactionId || '',
            transactionId: pay.transactionId || pay.submittedUtr || '',
            verifiedTransactionId: pay.verifiedTransactionId || '',
            verifiedTransactionAmount: pay.verifiedTransactionAmount ?? null,
            transactionStatus: pay.transactionStatus || 'UNVERIFIED',
            verificationSource: pay.verificationSource || 'MANUAL_REVIEW_REQUIRED',
            status: toCanonicalPaymentStatus(pay.status),
            submittedAt: pay.submittedAt || pay.createdAt,
            verifiedAt: pay.verifiedAt || null,
            approvedAt: pay.approvedAt || null,
            rejectedAt: pay.rejectedAt || null,
            rejectionReason: pay.rejectionReason || '',
            hasScreenshot: Boolean(pay.screenshot && (pay.screenshot.relativePath || pay.screenshot.cloudPublicId)),
            emailNotification: pay.emailNotification || null,
            verifiedBy: pay.verifiedBy ? { id: pay.verifiedBy._id, name: pay.verifiedBy.name, email: pay.verifiedBy.email } : null,
            verificationHistory: pay.verificationHistory || [],
          }
        : r.student
          ? {
              id: null,
              paymentId: r.student.payment?.paymentId || null,
              category: r.student.level,
              expectedAmount: r.student.payment?.expectedAmount ?? r.student.payment?.amount ?? 0,
              amount: r.student.payment?.amount || 0,
              submittedUtr: r.student.payment?.transactionRef || '',
              transactionId: r.student.payment?.transactionRef || '',
              verifiedTransactionAmount: r.student.payment?.verifiedAmount ?? null,
              transactionStatus: r.student.payment?.transactionStatus || 'UNVERIFIED',
              verificationSource: r.student.payment?.verificationSource || 'LEGACY_RECORD',
              status: toCanonicalPaymentStatus(r.student.payment?.status),
              submittedAt: r.student.payment?.submittedAt || r.createdAt,
              verifiedAt: r.student.payment?.verifiedAt || r.student.payment?.rejectedAt || null,
              rejectionReason: r.student.payment?.rejectionReason || r.student.payment?.note || '',
              hasScreenshot: Boolean(r.student.payment?.screenshotPath),
              emailNotification: null,
              verifiedBy: null,
              verificationHistory: [],
            }
          : null,
      event: r.event && { id: r.event._id, name: r.event.name, slug: r.event.slug, category: r.event.category },
      participation: p ? p.status : 'registered',
      certificate: c
        ? {
            id: c._id,
            certificateId: c.certificateId,
            generatedAt: c.generatedAt,
            emailStatus: c.email.status,
            emailedAt: c.email.sentAt,
            lastError: c.email.lastError,
            attempts: c.email.attempts,
            resendCount: c.email.resendCount,
          }
        : null,
    };
  });
}

async function listRegistrations(q, { paginate = true } = {}) {
  const filter = await buildRegistrationFilter(q);
  const total = await Registration.countDocuments(filter);
  let query = Registration.find(filter).sort({ createdAt: -1 }).populate('student').populate('event');
  if (paginate) query = query.skip((q.page - 1) * q.limit).limit(q.limit);
  const regs = await query;
  return { total, items: await hydrate(regs) };
}

async function getStats() {
  const events = await Event.find().sort({ order: 1 });
  const statuses = ['registered', 'attended', 'completed', 'not_completed'];
  const [
    totalStudents,
    ugStudents,
    pgStudents,
    totalRegistrations,
    ugStudentIds,
    pgStudentIds,
    ...rest
  ] = await Promise.all([
    Student.countDocuments(),
    Student.countDocuments({ level: 'UG' }),
    Student.countDocuments({ level: 'PG' }),
    Registration.countDocuments(),
    Student.find({ level: 'UG' }).distinct('_id'),
    Student.find({ level: 'PG' }).distinct('_id'),
    ...statuses.map((s) => ParticipationStatus.countDocuments({ status: s })),
    Certificate.countDocuments(),
    Certificate.countDocuments({ 'email.status': 'sent' }),
    Certificate.countDocuments({ 'email.status': 'failed' }),
    Student.countDocuments({ 'payment.status': { $in: ['MANUAL REVIEW', 'PENDING', 'pending', 'PENDING_VERIFICATION'] } }),
    Student.countDocuments({ 'payment.status': { $in: ['APPROVED', 'verified'] } }),
    Student.countDocuments({ 'payment.status': { $in: ['REJECTED', 'rejected'] } }),
    Student.find({ 'payment.status': { $in: ['APPROVED', 'verified'] } }).select('level payment.amount'),
  ]);
  const [registered, attended, completed, notCompleted, certsGenerated, certsEmailed, certsFailed, payManualReview, payApproved, payRejected, approvedStudents] = rest;

  const ugCollectedAmount = approvedStudents
    .filter((s) => s.level === 'UG')
    .reduce((sum, s) => sum + (s.payment.amount || 0), 0);
  const pgCollectedAmount = approvedStudents
    .filter((s) => s.level === 'PG')
    .reduce((sum, s) => sum + (s.payment.amount || 0), 0);

  const [ugRegistrations, pgRegistrations] = await Promise.all([
    ugStudentIds.length ? Registration.countDocuments({ student: { $in: ugStudentIds } }) : 0,
    pgStudentIds.length ? Registration.countDocuments({ student: { $in: pgStudentIds } }) : 0,
  ]);

  const eventWise = await Promise.all(
    events.map(async (e) => {
      const regIds = await Registration.find({ event: e._id }).distinct('_id');
      const done = regIds.length ? await ParticipationStatus.countDocuments({ registration: { $in: regIds }, status: 'completed' }) : 0;
      return { id: e._id, name: e.name, category: e.category, isActive: e.isActive, registrations: regIds.length, completed: done };
    })
  );

  return {
    totalStudents,
    ugStudents,
    pgStudents,
    totalRegistrations,
    ugRegistrations,
    pgRegistrations,
    participation: { registered, attended, completed, notCompleted, pending: registered + attended },
    certificates: { generated: certsGenerated, emailed: certsEmailed, failed: certsFailed },
    payments: {
      manualReview: payManualReview,
      approved: payApproved,
      rejected: payRejected,
      verifiedAmount: ugCollectedAmount + pgCollectedAmount,
      ugAmount: ugCollectedAmount,
      pgAmount: pgCollectedAmount,
    },
    eventWise,
    symposium: { name: S.name, date: S.dateLabel },
  };
}

module.exports = { listRegistrations, getStats, hydrate };
