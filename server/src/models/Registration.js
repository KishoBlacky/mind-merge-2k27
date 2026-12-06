const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema(
  {
    // Human friendly ID shown to the student, e.g. MM27-7K3Q9XZA
    registrationId: { type: String, required: true, unique: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    registrationStatus: {
      type: String,
      enum: ['APPROVED', 'REJECTED', 'MANUAL REVIEW', 'PENDING_VERIFICATION'],
      default: 'MANUAL REVIEW',
      index: true,
    },
    confirmationEmail: {
      status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
      sentAt: Date,
      error: String,
    },
  },
  { timestamps: true }
);

// A student can register for an event only once.
registrationSchema.index({ student: 1, event: 1 }, { unique: true });

module.exports = mongoose.model('Registration', registrationSchema);
