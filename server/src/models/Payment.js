const mongoose = require('mongoose');

const PAYMENT_STATUSES = ['APPROVED', 'REJECTED', 'MANUAL REVIEW', 'PENDING_VERIFICATION'];
const TRANSACTION_STATUSES = ['SUCCESS', 'FAILED', 'INVALID', 'UNVERIFIED', 'AMOUNT_MISMATCH'];

const historyEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['SUBMITTED', 'VERIFIED_AUTO', 'APPROVED', 'REJECTED', 'MANUAL REVIEW'],
      required: true,
    },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    byName: { type: String, trim: true },
    byEmail: { type: String, trim: true },
    at: { type: Date, default: Date.now },
    reason: { type: String, trim: true, maxlength: 500 },
    source: { type: String, trim: true, maxlength: 100 },
  },
  { _id: false }
);

const emailLogEntrySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['APPROVED', 'REJECTED', 'MANUAL REVIEW'], required: true },
    recipient: { type: String, trim: true, lowercase: true },
    status: { type: String, enum: ['sent', 'failed'], required: true },
    at: { type: Date, default: Date.now },
    attempt: { type: Number, default: 1 },
    error: { type: String, trim: true, maxlength: 400 },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    paymentId: { type: String, required: true, unique: true, trim: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    registrations: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Registration' }],
    registrationIds: [{ type: String, trim: true }],
    eventNames: [{ type: String, trim: true }],
    category: { type: String, enum: ['UG', 'PG'], required: true, index: true },
    expectedAmount: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    merchantUpiId: { type: String, trim: true, default: '' },
    paymentStatus: {
      type: String,
      enum: ['PENDING_VERIFICATION', 'APPROVED', 'REJECTED'],
      default: 'PENDING_VERIFICATION',
      index: true,
    },
    submittedUtr: { type: String, trim: true, uppercase: true },
    transactionId: { type: String, trim: true, uppercase: true, sparse: true, unique: true },
    verifiedTransactionId: { type: String, trim: true, uppercase: true },
    verifiedTransactionAmount: { type: Number, min: 0 },
    transactionStatus: { type: String, enum: TRANSACTION_STATUSES, default: 'UNVERIFIED', index: true },
    verificationSource: { type: String, trim: true, default: 'MANUAL_REVIEW_REQUIRED', maxlength: 120 },
    verificationTimestamp: Date,
    verificationDetails: { type: String, trim: true, maxlength: 500 },
    ocrDetails: {
      extractedUtr: { type: String, trim: true, uppercase: true },
      extractedAmount: { type: Number, min: 0 },
      matchStatus: { type: String, trim: true, maxlength: 60 },
      rawSummary: { type: String, trim: true, maxlength: 500 },
    },
    screenshot: {
      filename: { type: String, trim: true },
      originalName: { type: String, trim: true },
      mimeType: { type: String, trim: true },
      size: { type: Number, min: 0 },
      storage: { type: String, enum: ['local', 'cloud'], default: 'local' },
      relativePath: { type: String, trim: true },
      cloudPublicId: { type: String, trim: true },
      cloudVersion: { type: String, trim: true },
      cloudFormat: { type: String, trim: true },
      cloudType: { type: String, trim: true },
    },
    submittedAt: { type: Date, default: Date.now, index: true },
    status: { type: String, enum: PAYMENT_STATUSES, default: 'MANUAL REVIEW', index: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    verifiedAt: Date,
    approvedAt: Date,
    rejectedAt: Date,
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    adminReviewDetails: {
      adminId: { type: String, trim: true },
      name: { type: String, trim: true },
      email: { type: String, trim: true },
      reviewedAt: Date,
      note: { type: String, trim: true, maxlength: 500 },
    },
    verificationHistory: { type: [historyEntrySchema], default: [] },
    emailNotification: {
      recipient: { type: String, trim: true, lowercase: true },
      status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
      lastType: { type: String, enum: ['APPROVED', 'REJECTED', 'MANUAL REVIEW'] },
      sentAt: Date,
      retryCount: { type: Number, default: 0, min: 0 },
      error: String,
      sentTypes: { type: [String], default: [] },
      history: { type: [emailLogEntrySchema], default: [] },
    },
    receipt: {
      receiptNumber: { type: String, trim: true, uppercase: true, sparse: true, unique: true },
      generatedAt: Date,
      amount: { type: Number, min: 0 },
      paymentMethod: { type: String, trim: true, default: 'UPI' },
      paymentDate: Date,
      registrationDate: Date,
      studentName: { type: String, trim: true },
      collegeName: { type: String, trim: true },
      email: { type: String, trim: true, lowercase: true },
      category: { type: String, enum: ['UG', 'PG'] },
      eventNames: { type: [String], default: [] },
      registrationIds: { type: [String], default: [] },
      transactionId: { type: String, trim: true, uppercase: true },
      paymentStatus: { type: String, trim: true, default: 'SUCCESSFUL' },
    },
  },
  { timestamps: true }
);

paymentSchema.index({ registrationIds: 1 });
paymentSchema.index({ status: 1, category: 1, submittedAt: -1 });

const Payment = mongoose.model('Payment', paymentSchema);
Payment.STATUSES = PAYMENT_STATUSES;
Payment.TRANSACTION_STATUSES = TRANSACTION_STATUSES;
module.exports = Payment;
