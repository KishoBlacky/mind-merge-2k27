const mongoose = require('mongoose');

const STATUSES = ['registered', 'attended', 'completed', 'not_completed'];

const participationSchema = new mongoose.Schema(
  {
    registration: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true, unique: true },
    status: { type: String, enum: STATUSES, default: 'registered', index: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    history: [
      {
        _id: false,
        status: { type: String, enum: STATUSES },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

const Model = mongoose.model('ParticipationStatus', participationSchema);
Model.STATUSES = STATUSES;
module.exports = Model;
