const { env } = require('../config/env');
const { getFees } = require('../config/fees');
const { Student, Payment, Registration } = require('../models');
const { AppError, escapeRegex } = require('../utils/helpers');
const { newPaymentId, newRegistrationId } = require('../utils/ids');
const { logAdminAction } = require('./auditService');
const { sendMail } = require('./mailer');
const templates = require('./emailTemplates');
const { ensureReceiptForApprovedPayment, getReceiptPdfForPayment } = require('./receiptService');

const STUDENT_STATUS_MESSAGES = {
  APPROVED: 'Your payment has been verified and your registration for Mind Merge 2K27 is APPROVED.',
  REJECTED: 'Your payment verification was unsuccessful.',
  RECEIVED: 'We have received your registration and payment information. Our organizing team is reviewing the submitted transaction details before confirming your registration.',
};

const toCanonicalPaymentStatus = (raw) => {
  if (raw === 'APPROVED' || raw === 'verified') return 'APPROVED';
  if (raw === 'REJECTED' || raw === 'rejected') return 'REJECTED';
  return 'MANUAL REVIEW';
};

const toStudentVisibleStatus = (canonicalStatus) => (canonicalStatus === 'MANUAL REVIEW' ? 'RECEIVED' : canonicalStatus);

const toPaymentState = (canonicalStatus) => {
  if (canonicalStatus === 'APPROVED') return 'APPROVED';
  if (canonicalStatus === 'REJECTED') return 'REJECTED';
  return 'PENDING_VERIFICATION';
};

/** Generates a tamper-proof UPI deep link intent locked to the category's official fee, merchant UPI ID and Registration ID reference. */
async function buildUpiPaymentIntent(level) {
  if (level !== 'UG' && level !== 'PG') {
    throw new AppError(400, 'Choose UG or PG.');
  }
  if (!env.paymentEnabled || !env.upiConfigured) {
    throw new AppError(503, 'UPI payment is currently unavailable.');
  }
  const fees = getFees();
  const amount = fees.online[level];
  const merchantUpiId = env.upi.id;
  const payeeName = env.upi.payeeName || 'Mind Merge 2K27';

  // Pre-allocate an unused MM27-XXXXXXXX Registration ID so the UPI payment reference contains it.
  let registrationId = newRegistrationId();
  for (let i = 0; i < 5; i++) {
    const exists = await Registration.exists({ registrationId });
    if (!exists) break;
    registrationId = newRegistrationId();
  }

  const transactionRef = registrationId.replace(/[^A-Z0-9]/g, '');
  const baseLabel = level === 'UG' ? 'UG Event Registration' : 'PG Event Registration';
  const transactionNote = `${baseLabel} ${registrationId}`;
  const upiQuery = `pa=${merchantUpiId}&pn=${encodeURIComponent(payeeName)}&am=${encodeURIComponent(String(amount))}&cu=INR&tn=${encodeURIComponent(transactionNote)}&tr=${encodeURIComponent(transactionRef)}`;
  const upiUri = `upi://pay?${upiQuery}`;

  return {
    level,
    registrationId,
    transactionRef,
    amount,
    currency: 'INR',
    merchantUpiId,
    payeeName,
    transactionNote,
    upiQuery,
    upiUri,
    label: `${level} Registration – ₹${amount}`,
  };
}

function serializePayment(p) {
  if (!p) return null;
  const canonicalStatus = toCanonicalPaymentStatus(p.status);
  return {
    id: p._id,
    paymentId: p.paymentId,
    category: p.category,
    expectedAmount: p.expectedAmount ?? p.amount ?? 0,
    amount: p.amount ?? p.expectedAmount ?? 0,
    merchantUpiId: p.merchantUpiId || env.upi.id || '',
    paymentStatus: p.paymentStatus || toPaymentState(canonicalStatus),
    eventNames: p.eventNames || [],
    submittedUtr: p.submittedUtr || p.transactionId || '',
    transactionId: p.transactionId || p.submittedUtr || '',
    verifiedTransactionId: p.verifiedTransactionId || '',
    verifiedTransactionAmount: p.verifiedTransactionAmount ?? null,
    transactionStatus: p.transactionStatus || 'UNVERIFIED',
    verificationSource: p.verificationSource || 'MANUAL_REVIEW_REQUIRED',
    verificationTimestamp: p.verificationTimestamp || p.verifiedAt || null,
    verificationDetails: p.verificationDetails || '',
    ocrDetails: p.ocrDetails || null,
    status: canonicalStatus,
    submittedAt: p.submittedAt || p.createdAt,
    verifiedAt: p.verifiedAt || null,
    approvedAt: p.approvedAt || (canonicalStatus === 'APPROVED' ? p.verifiedAt || null : null),
    rejectedAt: p.rejectedAt || (canonicalStatus === 'REJECTED' ? p.verifiedAt || null : null),
    rejectionReason: p.rejectionReason || '',
    adminReviewDetails: p.adminReviewDetails || null,
    hasScreenshot: Boolean(p.screenshot && (p.screenshot.relativePath || p.screenshot.cloudPublicId)),
    screenshotMeta: p.screenshot?.relativePath || p.screenshot?.cloudPublicId
      ? { originalName: p.screenshot.originalName, mimeType: p.screenshot.mimeType, size: p.screenshot.size, storage: p.screenshot.storage || 'local' }
      : null,
    registrationIds: p.registrationIds || [],
    verificationHistory: (p.verificationHistory || []).map((h) => ({
      action: h.action === 'PENDING' ? 'MANUAL REVIEW' : h.action,
      byName: h.byName || '',
      byEmail: h.byEmail || '',
      at: h.at,
      reason: h.reason || '',
      source: h.source || '',
    })),
    emailNotification: p.emailNotification
      ? {
          recipient: p.emailNotification.recipient || p.student?.email || '',
          status: p.emailNotification.status || 'pending',
          lastType: p.emailNotification.lastType || null,
          sentAt: p.emailNotification.sentAt || null,
          retryCount: p.emailNotification.retryCount || 0,
          error: p.emailNotification.error || null,
          sentTypes: p.emailNotification.sentTypes || [],
          history: p.emailNotification.history || [],
        }
      : null,
    receipt: p.receipt?.receiptNumber
      ? {
          receiptNumber: p.receipt.receiptNumber,
          generatedAt: p.receipt.generatedAt,
          amount: p.receipt.amount,
          paymentMethod: p.receipt.paymentMethod || 'UPI',
          paymentDate: p.receipt.paymentDate,
          registrationDate: p.receipt.registrationDate,
          studentName: p.receipt.studentName,
          collegeName: p.receipt.collegeName,
          email: p.receipt.email,
          category: p.receipt.category,
          eventNames: p.receipt.eventNames || [],
          registrationIds: p.receipt.registrationIds || [],
          transactionId: p.receipt.transactionId,
          paymentStatus: p.receipt.paymentStatus || 'SUCCESSFUL',
        }
      : null,
    student: p.student && p.student._id
      ? {
          id: p.student._id,
          name: p.student.name,
          rollNumber: p.student.rollNumber,
          mobileNumber: p.student.mobileNumber || '',
          college: p.student.college,
          department: p.student.department || '',
          yearOfStudy: p.student.yearOfStudy || '',
          email: p.student.email,
          level: p.student.level,
        }
      : undefined,
    verifiedBy: p.verifiedBy && p.verifiedBy._id
      ? { id: p.verifiedBy._id, adminId: p.verifiedBy.adminId, name: p.verifiedBy.name, email: p.verifiedBy.email }
      : null,
  };
}

/** Ensures a Payment document exists even for legacy Student documents created prior to the Payment model. */
async function ensurePaymentForStudent(student) {
  if (student.payment?.paymentRef) {
    const existing = await Payment.findById(student.payment.paymentRef);
    if (existing) return existing;
  }
  const existingByStudent = await Payment.findOne({ student: student._id }).sort({ createdAt: -1 });
  if (existingByStudent) return existingByStudent;

  const regs = await Registration.find({ student: student._id });
  const canonicalStatus = toCanonicalPaymentStatus(student.payment?.status);
  const payment = await Payment.create({
    paymentId: student.payment?.paymentId || newPaymentId(),
    student: student._id,
    registrations: regs.map((r) => r._id),
    registrationIds: regs.map((r) => r.registrationId),
    category: student.level,
    expectedAmount: student.payment?.expectedAmount ?? student.payment?.amount ?? 0,
    amount: student.payment?.amount || 0,
    submittedUtr: student.payment?.transactionRef || undefined,
    transactionId: student.payment?.transactionRef || undefined,
    transactionStatus: canonicalStatus === 'APPROVED' ? 'SUCCESS' : canonicalStatus === 'REJECTED' ? 'FAILED' : 'UNVERIFIED',
    verificationSource: 'LEGACY_MIGRATION',
    screenshot: student.payment?.screenshotPath ? { relativePath: student.payment.screenshotPath, storage: 'local' } : undefined,
    submittedAt: student.payment?.submittedAt || student.createdAt,
    status: canonicalStatus,
    verifiedAt: student.payment?.verifiedAt,
    approvedAt: student.payment?.approvedAt || (canonicalStatus === 'APPROVED' ? student.payment?.verifiedAt : undefined),
    rejectedAt: student.payment?.rejectedAt || (canonicalStatus === 'REJECTED' ? student.payment?.rejectedAt : undefined),
    verifiedBy: student.payment?.verifiedBy,
    rejectionReason: student.payment?.rejectionReason || student.payment?.note,
    verificationHistory: [{ action: 'SUBMITTED', at: student.payment?.submittedAt || student.createdAt }],
  });
  student.payment.paymentRef = payment._id;
  student.payment.paymentId = payment.paymentId;
  student.payment.status = canonicalStatus;
  await student.save();
  return payment;
}

/**
 * Reliable transactional email sender for payment decisions (APPROVED, REJECTED, MANUAL REVIEW).
 * Prevents duplicate sends for the same decision type, logs delivery history and never rolls back
 * an approved/rejected status if SMTP fails.
 */
async function dispatchPaymentEmail(payment, student, type, reason, { forceRetry = false, verificationResult = null } = {}) {
  const existingSentTypes = payment.emailNotification?.sentTypes || [];
  if (!forceRetry && existingSentTypes.includes(type)) {
    return { sent: true, alreadySent: true, error: null };
  }

  const attemptNumber = (payment.emailNotification?.history?.length || 0) + 1;
  const now = new Date();

  try {
    const regs = await Registration.find({ student: student._id }).populate('event');
    const items = regs.map((r) => ({ registrationId: r.registrationId, eventName: r.event?.name || 'Event' }));
    let mail;
    let attachments = [];
    if (type === 'APPROVED') {
      const { receipt, pdf } = await getReceiptPdfForPayment(payment._id);
      mail = templates.paymentApprovedEmail({ student, payment, registrations: items, receipt });
      attachments = [
        {
          filename: `MindMerge2K27-Receipt-${receipt.receiptNumber}.pdf`,
          content: pdf,
          contentType: 'application/pdf',
        },
      ];
    } else if (type === 'REJECTED') {
      mail = templates.paymentRejectedEmail({ student, payment, registrations: items, reason });
    } else {
      mail = templates.manualReviewEmail({ student, payment, registrations: items });
    }

    await sendMail({ to: student.email, ...mail, attachments });

    await Payment.updateOne(
      { _id: payment._id },
      {
        $set: {
          'emailNotification.recipient': student.email,
          'emailNotification.status': 'sent',
          'emailNotification.lastType': type,
          'emailNotification.sentAt': now,
          'emailNotification.error': null,
        },
        ...(forceRetry ? { $inc: { 'emailNotification.retryCount': 1 } } : {}),
        $addToSet: { 'emailNotification.sentTypes': type },
        $push: {
          'emailNotification.history': {
            type,
            recipient: student.email,
            status: 'sent',
            at: now,
            attempt: attemptNumber,
          },
        },
      }
    );

    if (type === 'APPROVED') {
      await Registration.updateMany(
        { student: student._id },
        { 'confirmationEmail.status': 'sent', 'confirmationEmail.sentAt': now, 'confirmationEmail.error': null }
      ).catch(() => {});
    }

    if (type === 'MANUAL REVIEW' && !forceRetry && env.admin.notifyEmail) {
      const alert = templates.adminManualReviewAlert({ student, payment, registrations: items, verificationResult });
      sendMail({ to: env.admin.notifyEmail, ...alert }).catch((err) => {
        console.error('[email] admin manual review alert failed:', err.message);
      });
    }

    return { sent: true, alreadySent: false, error: null };
  } catch (err) {
    const msg = String(err.message).slice(0, 350);
    console.error(`[email] payment ${type} notification failed:`, msg);

    await Payment.updateOne(
      { _id: payment._id },
      {
        $set: {
          'emailNotification.recipient': student.email,
          'emailNotification.status': 'failed',
          'emailNotification.lastType': type,
          'emailNotification.error': msg,
        },
        ...(forceRetry ? { $inc: { 'emailNotification.retryCount': 1 } } : {}),
        $push: {
          'emailNotification.history': {
            type,
            recipient: student.email,
            status: 'failed',
            at: now,
            attempt: attemptNumber,
            error: msg,
          },
        },
      }
    ).catch(() => {});

    return { sent: false, alreadySent: false, error: msg };
  }
}

async function listPayments(q) {
  const filter = {};
  if (q.category) filter.category = q.category;
  if (q.status) {
    filter.status =
      q.status === 'MANUAL REVIEW' ? { $in: ['MANUAL REVIEW', 'PENDING', 'PENDING_VERIFICATION'] } : q.status;
  }

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    const studentIds = await Student.find({
      $or: [{ name: rx }, { email: rx }, { rollNumber: rx }, { college: rx }, { mobileNumber: rx }],
    }).distinct('_id');
    filter.$or = [
      { paymentId: rx },
      { 'receipt.receiptNumber': rx },
      { transactionId: rx },
      { submittedUtr: rx },
      { registrationIds: rx },
      { student: { $in: studentIds } },
    ];
  }

  const total = await Payment.countDocuments(filter);
  const rows = await Payment.find(filter)
    .sort({ submittedAt: -1, createdAt: -1 })
    .skip((q.page - 1) * q.limit)
    .limit(q.limit)
    .populate('student')
    .populate('verifiedBy', 'adminId name email');

  return { total, items: rows.map(serializePayment) };
}

async function syncStudentAndRegistrations(studentId, updates, regStatus) {
  const student = await Student.findById(studentId);
  if (student) {
    Object.assign(student.payment, updates);
    await student.save();
  }
  await Registration.updateMany({ student: studentId }, { $set: { registrationStatus: regStatus } });
  return student;
}

async function approvePayment(id, admin, req) {
  const existing = await Payment.findById(id);
  if (!existing) throw new AppError(404, 'Payment record not found.');

  const now = new Date();
  const updated = await Payment.findOneAndUpdate(
    { _id: existing._id, status: { $in: ['MANUAL REVIEW', 'PENDING', 'PENDING_VERIFICATION'] } },
    {
      $set: {
        status: 'APPROVED',
        paymentStatus: 'APPROVED',
        transactionStatus: 'SUCCESS',
        verificationSource: existing.verificationSource === 'VERIFICATION_API' ? 'VERIFICATION_API' : 'ADMIN_MANUAL',
        verifiedTransactionId: existing.verifiedTransactionId || existing.transactionId,
        verifiedTransactionAmount: existing.verifiedTransactionAmount ?? existing.expectedAmount ?? existing.amount,
        verificationTimestamp: existing.verificationTimestamp || now,
        verifiedBy: admin._id,
        verifiedAt: now,
        approvedAt: now,
        rejectedAt: undefined,
        rejectionReason: undefined,
        adminReviewDetails: {
          adminId: admin.adminId,
          name: admin.name,
          email: admin.email,
          reviewedAt: now,
          note: 'Approved by administrator.',
        },
      },
      $push: {
        verificationHistory: {
          action: 'APPROVED',
          by: admin._id,
          byName: admin.name,
          byEmail: admin.email,
          at: now,
          source: 'ADMIN_MANUAL',
        },
      },
    },
    { new: true }
  )
    .populate('student')
    .populate('verifiedBy', 'adminId name email');

  if (!updated) {
    if (existing.status === 'APPROVED') {
      throw new AppError(409, 'This payment has already been approved.');
    }
    throw new AppError(409, 'This payment was already rejected and cannot be approved.');
  }

  const student = await syncStudentAndRegistrations(
    updated.student._id || updated.student,
    {
      status: 'APPROVED',
      paymentStatus: 'APPROVED',
      transactionStatus: 'SUCCESS',
      verificationSource: updated.verificationSource,
      verifiedAmount: updated.verifiedTransactionAmount,
      verifiedAt: now,
      approvedAt: now,
      verifiedBy: admin._id,
      rejectedAt: undefined,
      rejectedBy: undefined,
      rejectionReason: undefined,
      note: undefined,
    },
    'APPROVED'
  );

  await ensureReceiptForApprovedPayment(updated._id);

  await logAdminAction({
    admin,
    action: 'PAYMENT_APPROVED',
    targetType: 'Payment',
    targetId: updated.paymentId,
    details: { studentId: String(updated.student._id), amount: updated.amount, transactionId: updated.transactionId },
    req,
  });

  const emailResult = student ? await dispatchPaymentEmail(updated, student, 'APPROVED') : { sent: false, error: null };
  const refreshed = await Payment.findById(updated._id).populate('student').populate('verifiedBy', 'adminId name email');
  return { payment: serializePayment(refreshed || updated), email: emailResult };
}

async function rejectPayment(id, reason, admin, req) {
  const existing = await Payment.findById(id);
  if (!existing) throw new AppError(404, 'Payment record not found.');

  const now = new Date();
  const updated = await Payment.findOneAndUpdate(
    { _id: existing._id, status: { $in: ['MANUAL REVIEW', 'PENDING', 'PENDING_VERIFICATION'] } },
    {
      $set: {
        status: 'REJECTED',
        paymentStatus: 'REJECTED',
        transactionStatus: existing.transactionStatus === 'SUCCESS' ? 'FAILED' : existing.transactionStatus || 'FAILED',
        verificationSource: existing.verificationSource === 'VERIFICATION_API' ? 'VERIFICATION_API' : 'ADMIN_MANUAL',
        verificationTimestamp: existing.verificationTimestamp || now,
        verifiedBy: admin._id,
        verifiedAt: now,
        rejectedAt: now,
        approvedAt: undefined,
        rejectionReason: reason,
        adminReviewDetails: {
          adminId: admin.adminId,
          name: admin.name,
          email: admin.email,
          reviewedAt: now,
          note: reason,
        },
      },
      $push: {
        verificationHistory: {
          action: 'REJECTED',
          by: admin._id,
          byName: admin.name,
          byEmail: admin.email,
          at: now,
          reason,
          source: 'ADMIN_MANUAL',
        },
      },
    },
    { new: true }
  )
    .populate('student')
    .populate('verifiedBy', 'adminId name email');

  if (!updated) {
    if (existing.status === 'REJECTED') {
      throw new AppError(409, 'This payment has already been rejected.');
    }
    throw new AppError(409, 'This payment has already been approved and cannot be rejected.');
  }

  const student = await syncStudentAndRegistrations(
    updated.student._id || updated.student,
    {
      status: 'REJECTED',
      paymentStatus: 'REJECTED',
      transactionStatus: updated.transactionStatus,
      verificationSource: updated.verificationSource,
      rejectedAt: now,
      rejectedBy: admin._id,
      rejectionReason: reason,
      note: reason,
      verifiedAt: now,
      approvedAt: undefined,
      verifiedBy: undefined,
    },
    'REJECTED'
  );

  await logAdminAction({
    admin,
    action: 'PAYMENT_REJECTED',
    targetType: 'Payment',
    targetId: updated.paymentId,
    details: { studentId: String(updated.student._id), reason, transactionId: updated.transactionId },
    req,
  });

  const emailResult = student ? await dispatchPaymentEmail(updated, student, 'REJECTED', reason) : { sent: false, error: null };
  const refreshed = await Payment.findById(updated._id).populate('student').populate('verifiedBy', 'adminId name email');
  return { payment: serializePayment(refreshed || updated), email: emailResult };
}

async function markManualReview(id, note, admin, req) {
  const existing = await Payment.findById(id);
  if (!existing) throw new AppError(404, 'Payment record not found.');
  if (existing.status === 'APPROVED') {
    throw new AppError(409, 'An already approved payment cannot be moved back to Manual Review.');
  }

  const now = new Date();
  const reasonText = note?.trim() || 'Flagged for administrator manual review.';
  const wasRejected = existing.status === 'REJECTED';

  const updated = await Payment.findByIdAndUpdate(
    existing._id,
    {
      $set: {
        status: 'MANUAL REVIEW',
        paymentStatus: 'PENDING_VERIFICATION',
        transactionStatus: 'UNVERIFIED',
        verificationSource: 'ADMIN_MANUAL',
        verifiedBy: admin._id,
        verifiedAt: undefined,
        rejectedAt: undefined,
        rejectionReason: undefined,
        verificationDetails: reasonText,
        adminReviewDetails: {
          adminId: admin.adminId,
          name: admin.name,
          email: admin.email,
          reviewedAt: now,
          note: reasonText,
        },
      },
      $push: {
        verificationHistory: {
          action: 'MANUAL REVIEW',
          by: admin._id,
          byName: admin.name,
          byEmail: admin.email,
          at: now,
          reason: reasonText,
          source: 'ADMIN_MANUAL',
        },
      },
    },
    { new: true }
  )
    .populate('student')
    .populate('verifiedBy', 'adminId name email');

  const student = await syncStudentAndRegistrations(
    updated.student._id || updated.student,
    {
      status: 'MANUAL REVIEW',
      paymentStatus: 'PENDING_VERIFICATION',
      transactionStatus: 'UNVERIFIED',
      verificationSource: 'ADMIN_MANUAL',
      note: reasonText,
      rejectionReason: undefined,
      rejectedAt: undefined,
      rejectedBy: undefined,
      verifiedAt: undefined,
      verifiedBy: undefined,
    },
    'MANUAL REVIEW'
  );

  await logAdminAction({
    admin,
    action: 'PAYMENT_MARKED_MANUAL_REVIEW',
    targetType: 'Payment',
    targetId: updated.paymentId,
    details: { note: reasonText, previousStatus: existing.status },
    req,
  });

  const emailResult =
    wasRejected && student
      ? await dispatchPaymentEmail(updated, student, 'MANUAL REVIEW')
      : { sent: false, skipped: true, error: null };

  const refreshed = await Payment.findById(updated._id).populate('student').populate('verifiedBy', 'adminId name email');
  return { payment: serializePayment(refreshed), email: emailResult };
}

async function retryPaymentEmail(id, admin, req) {
  const payment = await Payment.findById(id).populate('student').populate('verifiedBy', 'adminId name email');
  if (!payment) throw new AppError(404, 'Payment record not found.');
  if (!payment.student) throw new AppError(404, 'Linked student record not found.');

  const type = toCanonicalPaymentStatus(payment.status);
  const alreadySent =
    payment.emailNotification?.status === 'sent' &&
    payment.emailNotification?.lastType === type &&
    (payment.emailNotification?.sentTypes || []).includes(type);

  if (alreadySent) {
    return { payment: serializePayment(payment), email: { sent: true, alreadySent: true, error: null } };
  }

  const emailResult = await dispatchPaymentEmail(payment, payment.student, type, payment.rejectionReason, { forceRetry: true });

  await logAdminAction({
    admin,
    action: 'PAYMENT_EMAIL_RETRIED',
    targetType: 'Payment',
    targetId: payment.paymentId,
    details: { type, sent: emailResult.sent, error: emailResult.error },
    req,
  });

  const refreshed = await Payment.findById(payment._id).populate('student').populate('verifiedBy', 'adminId name email');
  return { payment: serializePayment(refreshed), email: emailResult };
}

async function applyAutomatedDecision(paymentId, payload) {
  const existing = await Payment.findById(paymentId).populate('student');
  if (!existing) throw new AppError(404, 'Payment record not found.');
  if (existing.status === 'APPROVED' || existing.status === 'REJECTED') {
    return serializePayment(existing);
  }

  const now = new Date();
  const expectedAmount = existing.expectedAmount ?? existing.amount;
  const source = payload.source || 'WEBHOOK';

  let nextStatus = 'MANUAL REVIEW';
  let txStatus = 'UNVERIFIED';
  let reason = payload.reason || '';

  if (payload.status === 'INVALID') {
    nextStatus = 'REJECTED';
    txStatus = 'INVALID';
    reason = reason || 'Transaction ID reported invalid by payment provider webhook.';
  } else if (payload.status === 'FAILED') {
    nextStatus = 'REJECTED';
    txStatus = 'FAILED';
    reason = reason || 'Transaction failed per payment provider webhook.';
  } else if (payload.status === 'SUCCESS') {
    if (payload.amount !== undefined && Number(payload.amount) !== Number(expectedAmount)) {
      nextStatus = 'REJECTED';
      txStatus = 'AMOUNT_MISMATCH';
      reason = `Incorrect payment amount. Expected ₹${expectedAmount} for ${existing.category}, but received ₹${payload.amount}.`;
    } else if (payload.amount !== undefined) {
      nextStatus = 'APPROVED';
      txStatus = 'SUCCESS';
      reason = 'Transaction confirmed SUCCESS via signed webhook.';
    }
  }

  if (nextStatus === 'MANUAL REVIEW') {
    return serializePayment(existing);
  }

  const updated = await Payment.findOneAndUpdate(
    { _id: existing._id, status: { $in: ['MANUAL REVIEW', 'PENDING', 'PENDING_VERIFICATION'] } },
    {
      $set: {
        status: nextStatus,
        paymentStatus: toPaymentState(nextStatus),
        transactionStatus: txStatus,
        verificationSource: source,
        verifiedTransactionId: payload.transactionId,
        verifiedTransactionAmount: payload.amount,
        verificationTimestamp: now,
        verificationDetails: reason,
        verifiedAt: now,
        ...(nextStatus === 'APPROVED' ? { approvedAt: now, rejectionReason: undefined } : { rejectedAt: now, rejectionReason: reason }),
      },
      $push: {
        verificationHistory: {
          action: nextStatus === 'APPROVED' ? 'VERIFIED_AUTO' : 'REJECTED',
          at: now,
          reason,
          source,
        },
      },
    },
    { new: true }
  ).populate('student');

  if (!updated) return serializePayment(await Payment.findById(existing._id).populate('student'));

  const student = await syncStudentAndRegistrations(
    updated.student._id || updated.student,
    {
      status: nextStatus,
      paymentStatus: toPaymentState(nextStatus),
      transactionStatus: txStatus,
      verificationSource: source,
      verifiedAmount: payload.amount,
      verifiedAt: now,
      ...(nextStatus === 'APPROVED'
        ? { approvedAt: now, rejectionReason: undefined }
        : { rejectedAt: now, rejectionReason: reason }),
    },
    nextStatus
  );

  if (student) {
    await ensureReceiptForApprovedPayment(updated._id).catch(() => {});
    await dispatchPaymentEmail(updated, student, nextStatus, reason);
  }
  return serializePayment(await Payment.findById(updated._id).populate('student'));
}

async function lookupStudentPaymentStatus({ registrationId, email }) {
  const reg = await Registration.findOne({ registrationId: registrationId.toUpperCase() }).populate('student').populate('event');
  if (!reg || !reg.student || reg.student.email !== email.toLowerCase()) {
    throw new AppError(404, 'No registration found matching that Registration ID and email address.');
  }

  const student = reg.student;
  const [allRegs, payment] = await Promise.all([
    Registration.find({ student: student._id }).populate('event').sort({ createdAt: 1 }),
    Payment.findOne({ student: student._id }).sort({ createdAt: -1 }),
  ]);

  const canonicalStatus = toCanonicalPaymentStatus(payment ? payment.status : student.payment?.status);
  const visibleStatus = toStudentVisibleStatus(canonicalStatus);
  const rejectionReason = canonicalStatus === 'REJECTED' ? (payment?.rejectionReason || student.payment?.rejectionReason || student.payment?.note || '') : '';

  return {
    registrationId: reg.registrationId,
    student: {
      name: student.name,
      rollNumber: student.rollNumber,
      mobileNumber: student.mobileNumber || '',
      college: student.college,
      department: student.department || '',
      yearOfStudy: student.yearOfStudy || '',
      level: student.level,
      email: student.email,
    },
    registrations: allRegs.map((r) => ({
      registrationId: r.registrationId,
      eventName: r.event?.name || '',
      category: r.event?.category || '',
      registeredAt: r.createdAt,
    })),
    payment: {
      paymentId: payment?.paymentId || student.payment?.paymentId || null,
      category: payment?.category || student.level,
      amount: payment?.expectedAmount ?? payment?.amount ?? student.payment?.amount ?? 0,
      merchantUpiId: payment?.merchantUpiId || student.payment?.merchantUpiId || env.upi.id || '',
      paymentStatus: payment?.paymentStatus || student.payment?.paymentStatus || toPaymentState(canonicalStatus),
      transactionId: payment?.submittedUtr || payment?.transactionId || student.payment?.transactionRef || '',
      status: visibleStatus,
      statusLabel: visibleStatus === 'RECEIVED' ? 'Payment Details Received' : visibleStatus,
      statusMessage: STUDENT_STATUS_MESSAGES[visibleStatus],
      rejectionReason,
      submittedAt: payment?.submittedAt || student.payment?.submittedAt || student.createdAt,
      verifiedAt: canonicalStatus === 'MANUAL REVIEW' ? null : (payment?.verifiedAt || student.payment?.verifiedAt || student.payment?.rejectedAt || null),
      receiptNumber: canonicalStatus === 'APPROVED' ? (payment?.receipt?.receiptNumber || student.payment?.receiptNumber || null) : null,
    },
  };
}

module.exports = {
  STUDENT_STATUS_MESSAGES,
  toCanonicalPaymentStatus,
  toStudentVisibleStatus,
  toPaymentState,
  buildUpiPaymentIntent,
  serializePayment,
  ensurePaymentForStudent,
  dispatchPaymentEmail,
  listPayments,
  approvePayment,
  rejectPayment,
  markManualReview,
  retryPaymentEmail,
  applyAutomatedDecision,
  lookupStudentPaymentStatus,
};
