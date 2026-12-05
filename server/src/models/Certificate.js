const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema(
  {
    // One certificate per registration, enforced by the unique index (prevents duplicates).
    registration: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true, unique: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    certificateId: { type: String, required: true, unique: true },
    // Snapshot of what is printed, so the PDF can be regenerated identically later.
    snapshot: {
      studentName: String,
      college: String,
      eventName: String,
      symposiumDate: String,
    },
    generatedAt: { type: Date, default: Date.now },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    email: {
      status: { type: String, enum: ['pending', 'sending', 'sent', 'failed'], default: 'pending', index: true },
      to: String,
      attempts: { type: Number, default: 0 },
      lockedAt: Date,
      sentAt: Date,
      lastError: String,
      resendCount: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Certificate', certificateSchema);
