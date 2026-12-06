const { env } = require('../config/env');
const { getFees } = require('../config/fees');
const { Student, Payment, Event, Registration, ParticipationStatus } = require('../models');
const { AppError, isDuplicateKey } = require('../utils/helpers');
const { newRegistrationId, newPaymentId } = require('../utils/ids');
const { saveScreenshotFile, removeScreenshotFile } = require('../middleware/upload');
const { verifyPaymentSubmission } = require('./paymentVerificationEngine');
const { ensureReceiptForApprovedPayment } = require('./receiptService');
const {
  dispatchPaymentEmail,
  toCanonicalPaymentStatus,
  toStudentVisibleStatus,
  toPaymentState,
} = require('./paymentService');

async function createRegistrationDoc(studentId, eventId, registrationStatus, preferredId = null) {
  let nextId = preferredId;
  for (let attempt = 0; attempt < 5; attempt++) {
    const registrationId = nextId || newRegistrationId();
    nextId = null;
    try {
      return await Registration.create({
        registrationId,
        student: studentId,
        event: eventId,
        registrationStatus,
      });
    } catch (err) {
      if (isDuplicateKey(err) && /registrationId/.test(err.message)) continue;
      throw err;
    }
  }
  throw new AppError(500, 'Could not generate a registration ID. Please try again.');
}

async function createPaymentDoc(payload) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await Payment.create({ ...payload, paymentId: newPaymentId() });
    } catch (err) {
      if (isDuplicateKey(err) && /paymentId/.test(err.message)) continue;
      throw err;
    }
  }
  throw new AppError(500, 'Could not generate a payment ID. Please try again.');
}

/**
 * Creates a student (or reuses the matching one), creates one registration per selected event,
 * stores the validated screenshot, runs the automated verification engine (routing to APPROVED,
 * REJECTED, or internal MANUAL REVIEW when authoritative verification is unavailable/inconclusive),
 * and triggers the corresponding email notification.
 */
async function register(input, file = null) {
  const events = await Event.find({ slug: { $in: input.events }, isActive: true });
  if (events.length !== input.events.length) {
    throw new AppError(400, 'One or more selected events are not open for registration.', {
      errors: { events: 'Select events from the list.' },
    });
  }
  const ineligible = events.filter((e) => e.category !== 'Common' && e.category !== input.level);
  if (ineligible.length) {
    throw new AppError(400, `${ineligible.map((e) => e.name).join(', ')} ${ineligible.length > 1 ? 'are' : 'is'} not open to ${input.level} students.`, {
      errors: { events: `Not open to ${input.level} students: ${ineligible.map((e) => e.name).join(', ')}` },
    });
  }

  const collegeKey = Student.collegeKeyOf(input.college);
  const [byEmail, byRoll] = await Promise.all([
    Student.findOne({ email: input.email }),
    Student.findOne({ rollNumber: input.rollNumber, collegeKey }),
  ]);
  if (byEmail && byRoll && String(byEmail._id) !== String(byRoll._id)) {
    throw new AppError(409, 'This email and roll number belong to two different registrations. Check both and try again.');
  }
  const existing = byEmail || byRoll;
  if (existing) {
    if (existing.email !== input.email) {
      throw new AppError(409, 'This roll number is already registered with a different email address.', {
        errors: { rollNumber: 'Already registered with a different email.' },
      });
    }
    if (existing.rollNumber !== input.rollNumber || existing.collegeKey !== collegeKey) {
      throw new AppError(409, 'This email address is already registered with a different roll number or college.', {
        errors: { email: 'Already registered with different details.' },
      });
    }
    if (existing.level !== input.level) {
      throw new AppError(409, `This student is already registered as ${existing.level}.`, {
        errors: { level: `Registered earlier as ${existing.level}.` },
      });
    }
    const dup = await Registration.find({ student: existing._id, event: { $in: events.map((e) => e._id) } });
    if (dup.length) {
      const names = events.filter((e) => dup.some((d) => String(d.event) === String(e._id))).map((e) => e.name);
      throw new AppError(409, `You are already registered for ${names.join(', ')}.`, {
        errors: { events: `Already registered: ${names.join(', ')}` },
      });
    }
  }

  if (!existing && env.paymentEnabled) {
    if (!input.transactionRef) {
      throw new AppError(400, 'Enter the transaction ID / UTR number from your payment.', {
        errors: { transactionRef: 'Enter the transaction ID / UTR number from your payment.' },
      });
    }
    if (!file) {
      throw new AppError(400, 'Upload your payment screenshot (JPG, JPEG, or PNG).', {
        errors: { screenshot: 'Upload your payment screenshot.' },
      });
    }
  }

  if (!existing && input.transactionRef) {
    const refUpper = input.transactionRef.toUpperCase();
    const [usedStudent, usedPayment] = await Promise.all([
      Student.findOne({ 'payment.transactionRef': refUpper }),
      Payment.findOne({ $or: [{ transactionId: refUpper }, { submittedUtr: refUpper }] }),
    ]);
    if (usedStudent || usedPayment) {
      throw new AppError(409, 'This transaction ID / UTR has already been used.', {
        errors: { transactionRef: 'This reference was already used for another registration.' },
      });
    }
  }

  const fees = getFees();
  const feeAmount = fees.online[input.level];
  const merchantUpiId = env.upiConfigured ? env.upi.id : '';

  if (input.paymentAmount !== undefined && Number(input.paymentAmount) !== feeAmount) {
    throw new AppError(400, `Payment amount mismatch. ${input.level} registration fee is ₹${feeAmount}.`);
  }
  if (input.merchantUpiId && merchantUpiId && input.merchantUpiId.toLowerCase() !== merchantUpiId.toLowerCase()) {
    throw new AppError(400, 'Invalid merchant UPI ID submitted.');
  }

  let savedScreenshot = null;
  if (!existing && file) {
    savedScreenshot = await saveScreenshotFile(file);
  }

  let verification = null;
  if (!existing && env.paymentEnabled) {
    verification = await verifyPaymentSubmission({
      transactionId: input.transactionRef,
      expectedAmount: feeAmount,
      category: input.level,
      studentEmail: input.email,
      screenshot: savedScreenshot,
    });
  }

  const initialDecision = existing
    ? toCanonicalPaymentStatus(existing.payment?.status)
    : verification?.decision || (env.paymentEnabled ? 'MANUAL REVIEW' : 'APPROVED');

  let student = existing;
  let createdStudent = false;
  let createdPayment = null;
  const createdRegs = [];
  const now = new Date();

  try {
    if (!student) {
      student = await Student.create({
        name: input.name,
        rollNumber: input.rollNumber,
        mobileNumber: input.mobileNumber,
        college: input.college,
        collegeKey,
        department: input.department,
        yearOfStudy: input.yearOfStudy,
        email: input.email,
        level: input.level,
        payment: {
          amount: feeAmount,
          expectedAmount: feeAmount,
          verifiedAmount: verification?.verifiedTransactionAmount,
          merchantUpiId,
          status: initialDecision,
          paymentStatus: toPaymentState(initialDecision),
          transactionStatus: verification?.transactionStatus || 'UNVERIFIED',
          verificationSource: verification?.verificationSource || 'MANUAL_REVIEW_REQUIRED',
          transactionRef: input.transactionRef,
          screenshotPath: savedScreenshot ? savedScreenshot.relativePath : undefined,
          submittedAt: now,
          rejectionReason: initialDecision === 'REJECTED' ? verification?.reason : undefined,
          verifiedAt: initialDecision === 'APPROVED' || initialDecision === 'REJECTED' ? now : undefined,
          approvedAt: initialDecision === 'APPROVED' ? now : undefined,
          rejectedAt: initialDecision === 'REJECTED' ? now : undefined,
        },
      });
      createdStudent = true;
    }

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const preferredId = i === 0 && input.registrationRef ? input.registrationRef : null;
      const reg = await createRegistrationDoc(student._id, ev._id, initialDecision, preferredId);
      createdRegs.push(reg);
      await ParticipationStatus.create({
        registration: reg._id,
        status: 'registered',
        history: [{ status: 'registered', at: now }],
      });
    }

    if (createdStudent && (input.transactionRef || savedScreenshot)) {
      const history = [{ action: 'SUBMITTED', at: now, source: 'STUDENT_FORM' }];
      if (initialDecision === 'APPROVED') {
        history.push({ action: 'VERIFIED_AUTO', at: now, reason: verification.reason, source: verification.verificationSource });
      } else if (initialDecision === 'REJECTED') {
        history.push({ action: 'REJECTED', at: now, reason: verification.reason, source: verification.verificationSource });
      } else {
        history.push({ action: 'MANUAL REVIEW', at: now, reason: verification?.reason, source: verification?.verificationSource });
      }

      createdPayment = await createPaymentDoc({
        student: student._id,
        registrations: createdRegs.map((r) => r._id),
        registrationIds: createdRegs.map((r) => r.registrationId),
        eventNames: events.map((e) => e.name),
        category: student.level,
        expectedAmount: feeAmount,
        amount: feeAmount,
        merchantUpiId,
        paymentStatus: toPaymentState(initialDecision),
        submittedUtr: input.transactionRef,
        transactionId: input.transactionRef,
        verifiedTransactionId: verification?.verifiedTransactionId,
        verifiedTransactionAmount: verification?.verifiedTransactionAmount,
        transactionStatus: verification?.transactionStatus || 'UNVERIFIED',
        verificationSource: verification?.verificationSource || 'MANUAL_REVIEW_REQUIRED',
        verificationTimestamp: verification?.verificationTimestamp || now,
        verificationDetails: verification?.reason || '',
        ocrDetails: verification?.ocrDetails,
        screenshot: savedScreenshot || undefined,
        submittedAt: now,
        status: initialDecision,
        verifiedAt: initialDecision === 'APPROVED' || initialDecision === 'REJECTED' ? now : undefined,
        approvedAt: initialDecision === 'APPROVED' ? now : undefined,
        rejectedAt: initialDecision === 'REJECTED' ? now : undefined,
        rejectionReason: initialDecision === 'REJECTED' ? verification?.reason : undefined,
        verificationHistory: history,
        emailNotification: { recipient: student.email, status: 'pending', retryCount: 0, sentTypes: [], history: [] },
      });
      student.payment.paymentRef = createdPayment._id;
      student.payment.paymentId = createdPayment.paymentId;
      await student.save();
    } else if (!createdStudent && student.payment?.paymentRef) {
      await Payment.updateOne(
        { _id: student.payment.paymentRef },
        {
          $addToSet: {
            registrations: { $each: createdRegs.map((r) => r._id) },
            registrationIds: { $each: createdRegs.map((r) => r.registrationId) },
            eventNames: { $each: events.map((e) => e.name) },
          },
        }
      );
      createdPayment = await Payment.findById(student.payment.paymentRef);
    }
  } catch (err) {
    await ParticipationStatus.deleteMany({ registration: { $in: createdRegs.map((r) => r._id) } }).catch(() => {});
    await Registration.deleteMany({ _id: { $in: createdRegs.map((r) => r._id) } }).catch(() => {});
    if (createdPayment) await Payment.deleteOne({ _id: createdPayment._id }).catch(() => {});
    if (createdStudent && student?._id) await Student.deleteOne({ _id: student._id }).catch(() => {});
    if (savedScreenshot) await removeScreenshotFile(savedScreenshot);
    if (isDuplicateKey(err)) {
      throw new AppError(409, 'You are already registered or this transaction ID was already submitted.');
    }
    throw err;
  }

  const items = createdRegs.map((r) => {
    const ev = events.find((e) => String(e._id) === String(r.event));
    return {
      registrationId: r.registrationId,
      eventName: ev.name,
      eventSlug: ev.slug,
    };
  });

  const canonicalStatus = toCanonicalPaymentStatus(createdPayment?.status || student.payment.status);
  const visibleStatus = toStudentVisibleStatus(canonicalStatus);

  const paymentSummary = {
    id: createdPayment?._id || student.payment?.paymentRef || null,
    paymentId: createdPayment?.paymentId || student.payment?.paymentId || null,
    amount: feeAmount,
    expectedAmount: feeAmount,
    merchantUpiId: createdPayment?.merchantUpiId || student.payment?.merchantUpiId || merchantUpiId,
    paymentStatus: createdPayment?.paymentStatus || student.payment?.paymentStatus || toPaymentState(canonicalStatus),
    status: visibleStatus,
    statusLabel: visibleStatus === 'RECEIVED' ? 'Payment Details Received' : visibleStatus,
    transactionId: createdPayment?.submittedUtr || createdPayment?.transactionId || student.payment.transactionRef || null,
    rejectionReason: canonicalStatus === 'REJECTED' ? (createdPayment?.rejectionReason || '') : '',
    submittedAt: createdPayment?.submittedAt || student.payment.submittedAt || now,
  };

  let receiptNumber = createdPayment?.receipt?.receiptNumber || student.payment?.receiptNumber || null;
  let emailDone = Promise.resolve({ sent: false, skipped: true });
  if (createdStudent && createdPayment) {
    if (canonicalStatus === 'APPROVED') {
      const generated = await ensureReceiptForApprovedPayment(createdPayment._id);
      receiptNumber = generated.receipt.receiptNumber;
    }
    emailDone = dispatchPaymentEmail(
      createdPayment,
      student,
      canonicalStatus,
      createdPayment.rejectionReason,
      { verificationResult: verification }
    );
  }
  paymentSummary.receiptNumber = canonicalStatus === 'APPROVED' ? receiptNumber : null;

  let message = 'Registration submitted.';
  if (env.paymentEnabled) {
    if (canonicalStatus === 'APPROVED') {
      message = 'Registration confirmed! Your payment has been verified and your registration is APPROVED.';
    } else if (canonicalStatus === 'REJECTED') {
      message = 'Payment verification was unsuccessful. Please review the rejection reason below.';
    } else {
      message = 'We have received your registration and payment details. Our organizing team will review your transaction and email you once confirmed.';
    }
  }

  return {
    message,
    student: {
      name: student.name,
      email: student.email,
      rollNumber: student.rollNumber,
      mobileNumber: student.mobileNumber,
      college: student.college,
      department: student.department,
      yearOfStudy: student.yearOfStudy,
      level: student.level,
    },
    payment: paymentSummary,
    registrations: items,
    emailDone,
  };
}

module.exports = { register };
