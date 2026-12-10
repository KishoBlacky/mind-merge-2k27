const mongoose = require('mongoose');

const DISTRIBUTION_STATUSES = ['pending', 'generating', 'sending', 'sent', 'failed'];

const certificateDistributionSchema = new mongoose.Schema(
  {
    distributionId: { type: String, required: true, unique: true },
    campaign: { type: mongoose.Schema.Types.ObjectId, ref: 'CertificateCampaign', required: true, index: true },
    templateSha256: { type: String, required: true, index: true },
    templateFilename: { type: String, required: true },
    registration: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    snapshot: {
      registrationId: String,
      studentName: String,
      college: String,
      eventName: String,
      email: String,
      category: String,
    },
    fieldsConfig: { type: mongoose.Schema.Types.Mixed, required: true },
    generatedFilename: { type: String, required: true },
    generatedAt: { type: Date, default: Date.now },
    status: { type: String, enum: DISTRIBUTION_STATUSES, default: 'pending', index: true },
    attempts: { type: Number, default: 0 },
    resendCount: { type: Number, default: 0 },
    lockedAt: { type: Date, default: null },
    sentAt: { type: Date, default: null, index: true },
    lastAttemptAt: { type: Date, default: null },
    failureReason: { type: String, default: '' },
  },
  { timestamps: true }
);

// Prevent duplicate distribution records for the same registration + certificate template.
certificateDistributionSchema.index({ registration: 1, templateSha256: 1 }, { unique: true });

const Model = mongoose.model('CertificateDistribution', certificateDistributionSchema);
Model.DISTRIBUTION_STATUSES = DISTRIBUTION_STATUSES;
module.exports = Model;
