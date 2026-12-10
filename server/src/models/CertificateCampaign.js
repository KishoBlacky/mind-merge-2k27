const mongoose = require('mongoose');

const CAMPAIGN_STATUSES = [
  'Ready to Send',
  'Processing',
  'Sending',
  'Paused – Daily Limit Reached',
  'Completed',
  'Completed with Errors',
  'Failed',
];

const certificateCampaignSchema = new mongoose.Schema(
  {
    campaignId: { type: String, required: true, unique: true },
    templateSha256: { type: String, required: true, index: true },
    templateFilename: { type: String, required: true },
    fieldsSnapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    filter: {
      level: { type: String, default: '' },
      eventId: { type: String, default: '' },
      search: { type: String, default: '' },
      eligibilityMode: { type: String, enum: ['approved_eligible', 'completed_only'], default: 'approved_eligible' },
    },
    status: { type: String, enum: CAMPAIGN_STATUSES, default: 'Ready to Send', index: true },
    batchConfig: {
      batchSize: { type: Number, default: 25, min: 1, max: 100 },
      batchDelayMs: { type: Number, default: 5000, min: 0, max: 300000 },
      itemDelayMs: { type: Number, default: 350, min: 0, max: 30000 },
      dailyLimit: { type: Number, default: 450, min: 1, max: 50000 },
      hourlyLimit: { type: Number, default: 80, min: 1, max: 10000 },
    },
    counters: {
      totalRecipients: { type: Number, default: 0 },
      generatedCount: { type: Number, default: 0 },
      sentCount: { type: Number, default: 0 },
      failedCount: { type: Number, default: 0 },
      pendingCount: { type: Number, default: 0 },
      currentBatch: { type: Number, default: 0 },
      totalBatches: { type: Number, default: 0 },
    },
    pauseReason: { type: String, default: '' },
    resumeAfter: { type: Date, default: null },
    lastError: { type: String, default: '' },
    startedAt: Date,
    completedAt: Date,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
  },
  { timestamps: true }
);

const Model = mongoose.model('CertificateCampaign', certificateCampaignSchema);
Model.CAMPAIGN_STATUSES = CAMPAIGN_STATUSES;
module.exports = Model;
