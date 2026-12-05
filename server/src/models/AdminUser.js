const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { newAdminId } = require('../utils/ids');

const adminSchema = new mongoose.Schema(
  {
    adminId: { type: String, unique: true, sparse: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    // superadmin can also add/edit events; coordinator manages participants, payments and certificates.
    role: { type: String, enum: ['superadmin', 'coordinator'], default: 'coordinator' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    tokenVersion: { type: Number, default: 0 },
    failedAttempts: { type: Number, default: 0 },
    lockUntil: Date,
    lastLoginAt: Date,
    resetTokenHash: { type: String, select: false },
    resetTokenExpiresAt: { type: Date, select: false },
  },
  { timestamps: true }
);

adminSchema.pre('validate', function (next) {
  if (!this.adminId) this.adminId = newAdminId();
  next();
});

adminSchema.statics.hashPassword = (plain) => bcrypt.hash(plain, 12);
adminSchema.methods.verifyPassword = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

module.exports = mongoose.model('AdminUser', adminSchema);
