const mongoose = require('mongoose');

const DEFAULT_FIELDS = {
  studentName: {
    label: 'Participant Name',
    xPct: 45,
    yPct: 43.2,
    maxWidthPct: 44.5,
    fontSize: 18,
    minFontSize: 10,
    fontFamily: 'timesBold',
    align: 'center',
    color: '#111827',
    uppercase: false,
  },
  college: {
    label: 'College Name',
    xPct: 12.5,
    yPct: 48.8,
    maxWidthPct: 77,
    fontSize: 15,
    minFontSize: 9,
    fontFamily: 'timesBold',
    align: 'center',
    color: '#1e3a8a',
    uppercase: false,
  },
  eventName: {
    label: 'Event Name',
    xPct: 41.5,
    yPct: 54.4,
    maxWidthPct: 48,
    fontSize: 16,
    minFontSize: 10,
    fontFamily: 'timesBold',
    align: 'center',
    color: '#111827',
    uppercase: false,
  },
};

const fieldConfigSchema = new mongoose.Schema(
  {
    xPct: { type: Number, required: true, min: 0, max: 98 },
    yPct: { type: Number, required: true, min: 2, max: 98 },
    maxWidthPct: { type: Number, required: true, min: 5, max: 98 },
    fontSize: { type: Number, required: true, min: 8, max: 72 },
    minFontSize: { type: Number, default: 9, min: 6, max: 36 },
    fontFamily: {
      type: String,
      enum: ['timesBold', 'times', 'helveticaBold', 'helvetica', 'courierBold'],
      default: 'timesBold',
    },
    align: { type: String, enum: ['left', 'center', 'right'], default: 'center' },
    color: { type: String, default: '#111827', trim: true },
    uppercase: { type: Boolean, default: false },
  },
  { _id: false }
);

const certificateTemplateSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'active' },
    originalFilename: { type: String, required: true, trim: true, maxlength: 180 },
    mimeType: { type: String, default: 'application/pdf' },
    sizeBytes: { type: Number, required: true, min: 1 },
    sha256: { type: String, required: true, index: true },
    pageWidth: { type: Number, required: true },
    pageHeight: { type: Number, required: true },
    pageCount: { type: Number, required: true, min: 1 },
    pdfBase64: { type: String, required: true, select: false },
    pdfData: { type: Buffer, select: false },
    fields: {
      studentName: { type: fieldConfigSchema, default: () => ({ ...DEFAULT_FIELDS.studentName }) },
      college: { type: fieldConfigSchema, default: () => ({ ...DEFAULT_FIELDS.college }) },
      eventName: { type: fieldConfigSchema, default: () => ({ ...DEFAULT_FIELDS.eventName }) },
    },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    uploadedAt: { type: Date, default: Date.now },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
  },
  { timestamps: true }
);

const Model = mongoose.model('CertificateTemplate', certificateTemplateSchema);
Model.DEFAULT_FIELDS = DEFAULT_FIELDS;
module.exports = Model;
