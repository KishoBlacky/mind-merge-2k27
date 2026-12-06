const mongoose = require('mongoose');

const paymentSummarySchema = new mongoose.Schema(
  {
    paymentRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    paymentId: { type: String, trim: true },
    receiptNumber: { type: String, trim: true, uppercase: true },
    amount: { type: Number, required: true, min: 0 },
    expectedAmount: { type: Number, min: 0 },
    verifiedAmount: { type: Number, min: 0 },
    merchantUpiId: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['APPROVED', 'REJECTED', 'MANUAL REVIEW', 'PENDING_VERIFICATION'], default: 'MANUAL REVIEW' },
    paymentStatus: { type: String, enum: ['PENDING_VERIFICATION', 'APPROVED', 'REJECTED'], default: 'PENDING_VERIFICATION' },
    transactionStatus: { type: String, trim: true, default: 'UNVERIFIED' },
    verificationSource: { type: String, trim: true },
    transactionRef: { type: String, trim: true, uppercase: true },
    screenshotPath: { type: String, trim: true },
    submittedAt: Date,
    note: { type: String, trim: true, maxlength: 500 },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    verifiedAt: Date,
    approvedAt: Date,
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    rejectedAt: Date,
    rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
  },
  { _id: false }
);

const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    rollNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
    mobileNumber: { type: String, trim: true, maxlength: 20, default: '' },
    college: { type: String, required: true, trim: true, maxlength: 120 },
    // Normalised college name, used so "ABC College" and "abc  college" count as one college.
    collegeKey: { type: String, required: true, index: true },
    department: { type: String, trim: true, maxlength: 100, default: '' },
    yearOfStudy: { type: String, trim: true, maxlength: 30, default: '' },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120, unique: true },
    level: { type: String, enum: ['UG', 'PG'], required: true, index: true },
    payment: { type: paymentSummarySchema, required: true },
  },
  { timestamps: true }
);

// One student per roll number within a college.
studentSchema.index({ rollNumber: 1, collegeKey: 1 }, { unique: true });
studentSchema.index({ name: 1 });

studentSchema.statics.collegeKeyOf = (college) => String(college).toLowerCase().replace(/\s+/g, ' ').trim();

module.exports = mongoose.model('Student', studentSchema);
