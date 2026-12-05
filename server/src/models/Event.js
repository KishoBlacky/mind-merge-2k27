const mongoose = require('mongoose');

const coordinatorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, trim: true, maxlength: 80 },
    phone: { type: String, trim: true, maxlength: 20 },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    // Who may take part: UG students, PG students, or both.
    category: { type: String, enum: ['UG', 'PG', 'Common'], required: true },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    rules: { type: [{ type: String, trim: true, maxlength: 400 }], default: [] },
    coordinators: { type: [coordinatorSchema], default: [] },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

eventSchema.statics.slugify = (name) =>
  String(name)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

module.exports = mongoose.model('Event', eventSchema);
