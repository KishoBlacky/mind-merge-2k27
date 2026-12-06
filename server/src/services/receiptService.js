const { Payment, Student, Registration } = require('../models');
const { AppError, isDuplicateKey } = require('../utils/helpers');
const { newReceiptNumber } = require('../utils/ids');
const { renderReceiptPdf } = require('./receiptPdf');

/**
 * Atomically generates and persists a unique payment receipt once a payment is APPROVED.
 * Calling repeatedly is safe and idempotent: never creates duplicate receipts.
 */
async function ensureReceiptForApprovedPayment(paymentId) {
  const existing = await Payment.findById(paymentId).populate('student');
  if (!existing) throw new AppError(404, 'Payment record not found.');
  if (existing.status !== 'APPROVED') {
    throw new AppError(409, 'A payment receipt can only be generated after payment verification and approval.');
  }

  if (existing.receipt && existing.receipt.receiptNumber) {
    return { payment: existing, receipt: existing.receipt, created: false };
  }

  const student = existing.student || (await Student.findById(existing.student));
  if (!student) throw new AppError(404, 'Linked student record not found.');

  const regs = await Registration.find({ student: student._id }).populate('event').sort({ createdAt: 1 });
  const registrationIds = regs.length
    ? regs.map((r) => r.registrationId).filter(Boolean)
    : existing.registrationIds || [];
  const eventNames = regs.length
    ? regs.map((r) => r.event?.name).filter(Boolean)
    : existing.eventNames || [];

  const amount = existing.verifiedTransactionAmount ?? existing.expectedAmount ?? existing.amount ?? student.payment?.amount ?? 0;
  const txId = existing.verifiedTransactionId || existing.submittedUtr || existing.transactionId || student.payment?.transactionRef || 'N/A';
  const now = new Date();

  for (let attempt = 0; attempt < 5; attempt++) {
    const receiptNumber = newReceiptNumber();
    const receiptPayload = {
      receiptNumber,
      generatedAt: now,
      amount,
      paymentMethod: 'UPI',
      paymentDate: existing.approvedAt || existing.verifiedAt || existing.submittedAt || now,
      registrationDate: regs[0]?.createdAt || existing.submittedAt || student.createdAt || now,
      studentName: student.name,
      collegeName: student.college,
      email: student.email,
      category: existing.category || student.level,
      eventNames,
      registrationIds,
      transactionId: txId,
      paymentStatus: 'SUCCESSFUL',
    };

    try {
      const updated = await Payment.findOneAndUpdate(
        {
          _id: existing._id,
          status: 'APPROVED',
          'receipt.receiptNumber': { $exists: false },
        },
        { $set: { receipt: receiptPayload } },
        { new: true }
      ).populate('student');

      if (!updated) {
        const refetched = await Payment.findById(existing._id).populate('student');
        if (refetched?.receipt?.receiptNumber) {
          return { payment: refetched, receipt: refetched.receipt, created: false };
        }
        throw new AppError(409, 'Payment is not approved for receipt generation.');
      }

      await Student.updateOne(
        { _id: student._id },
        { $set: { 'payment.receiptNumber': updated.receipt.receiptNumber } }
      );

      return { payment: updated, receipt: updated.receipt, created: true };
    } catch (err) {
      if (isDuplicateKey(err) && /receiptNumber/i.test(err.message)) continue;
      throw err;
    }
  }

  throw new AppError(500, 'Could not generate a unique payment receipt number. Please try again.');
}

async function getReceiptPdfForPayment(paymentId) {
  const { payment, receipt } = await ensureReceiptForApprovedPayment(paymentId);
  const pdf = await renderReceiptPdf(receipt);
  return { payment, receipt, pdf };
}

module.exports = {
  ensureReceiptForApprovedPayment,
  getReceiptPdfForPayment,
};
