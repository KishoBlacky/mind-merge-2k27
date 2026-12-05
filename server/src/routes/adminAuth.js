const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { env } = require('../config/env');
const { AdminUser } = require('../models');
const { asyncHandler, AppError } = require('../utils/helpers');
const { loginSchema, forgotPasswordSchema, resetPasswordSchema, changePasswordSchema } = require('../utils/schemas');
const { signToken, setSessionCookie, clearSessionCookie, requireAdmin } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimits');
const { logAdminAction } = require('../services/auditService');
const { sendMail } = require('../services/mailer');
const templates = require('../services/emailTemplates');

const router = express.Router();
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const RESET_TTL_MS = 15 * 60 * 1000;
// Used to spend the same time comparing when the email is unknown (avoids revealing which emails exist).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const hashResetToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

const publicAdmin = (a) => ({
  id: a._id,
  adminId: a.adminId,
  name: a.name,
  email: a.email,
  role: a.role,
  status: a.status || 'active',
  createdAt: a.createdAt,
  lastLoginAt: a.lastLoginAt || null,
});

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { email, password, rememberMe } = loginSchema.parse(req.body);
    const admin = await AdminUser.findOne({ email }).select('+passwordHash');
    const generic = new AppError(401, 'Incorrect email or password.');

    if (!admin) {
      await bcrypt.compare(password, DUMMY_HASH);
      throw generic;
    }
    if (admin.status === 'inactive') {
      throw new AppError(403, 'This admin account is disabled. Contact a superadmin.');
    }
    if (admin.lockUntil && admin.lockUntil > new Date()) {
      throw new AppError(423, 'This account is temporarily locked after too many failed attempts. Try again in a few minutes.');
    }
    const ok = await admin.verifyPassword(password);
    if (!ok) {
      admin.failedAttempts += 1;
      if (admin.failedAttempts >= MAX_ATTEMPTS) {
        admin.lockUntil = new Date(Date.now() + LOCK_MS);
        admin.failedAttempts = 0;
      }
      await admin.save();
      throw generic;
    }

    admin.failedAttempts = 0;
    admin.lockUntil = undefined;
    admin.lastLoginAt = new Date();
    await admin.save();

    const token = signToken(admin, { rememberMe });
    setSessionCookie(res, token, rememberMe);
    await logAdminAction({
      admin,
      action: 'ADMIN_LOGIN',
      targetType: 'AdminUser',
      targetId: admin._id,
      details: { rememberMe },
      req,
    });
    res.json({ token, admin: publicAdmin(admin), rememberMe: Boolean(rememberMe) });
  })
);

router.post(
  '/logout',
  requireAdmin,
  asyncHandler(async (req, res) => {
    // Increment tokenVersion so any captured JWT or cookie is invalidated immediately on the server.
    await AdminUser.updateOne({ _id: req.admin._id }, { $inc: { tokenVersion: 1 } });
    clearSessionCookie(res);
    await logAdminAction({ admin: req.admin, action: 'ADMIN_LOGOUT', targetType: 'AdminUser', targetId: req.admin._id, req });
    res.json({ message: 'Signed out.' });
  })
);

router.get('/me', requireAdmin, (req, res) => res.json({ admin: publicAdmin(req.admin) }));

router.post(
  '/change-password',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const admin = await AdminUser.findById(req.admin._id).select('+passwordHash');
    if (!(await admin.verifyPassword(currentPassword))) {
      throw new AppError(400, 'Current password is incorrect.', { errors: { currentPassword: 'Current password is incorrect.' } });
    }
    admin.passwordHash = await AdminUser.hashPassword(newPassword);
    admin.tokenVersion = (admin.tokenVersion || 0) + 1;
    await admin.save();

    const freshToken = signToken(admin);
    setSessionCookie(res, freshToken, false);
    await logAdminAction({ admin, action: 'ADMIN_PASSWORD_CHANGED', targetType: 'AdminUser', targetId: admin._id, req });
    res.json({ message: 'Password updated.', token: freshToken });
  })
);

router.post(
  '/forgot-password',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { email } = forgotPasswordSchema.parse(req.body);
    const genericMsg = 'If an active administrator account matches that email, a password reset link has been sent.';
    const admin = await AdminUser.findOne({ email, status: 'active' });

    if (!admin) {
      return res.json({ message: genericMsg });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    admin.resetTokenHash = hashResetToken(rawToken);
    admin.resetTokenExpiresAt = new Date(Date.now() + RESET_TTL_MS);
    await admin.save();

    const origin = (req.headers.origin && env.clientOrigins.includes(req.headers.origin)
      ? req.headers.origin
      : env.clientOrigins[0] || 'http://localhost:5173'
    ).replace(/\/$/, '');
    const resetUrl = `${origin}/admin/reset-password?token=${encodeURIComponent(rawToken)}`;

    try {
      const mail = templates.adminPasswordResetEmail({ admin, resetUrl, expiresMinutes: 15 });
      await sendMail({ to: admin.email, ...mail });
      await logAdminAction({ admin, action: 'ADMIN_PASSWORD_RESET_REQUESTED', targetType: 'AdminUser', targetId: admin._id, req });
    } catch (err) {
      console.error('[email] admin password reset mail failed:', err.message);
      admin.resetTokenHash = undefined;
      admin.resetTokenExpiresAt = undefined;
      await admin.save().catch(() => {});
      throw new AppError(503, 'Email service is currently unavailable to send a reset link. Contact a superadmin or run the server password reset script.');
    }

    res.json({ message: genericMsg });
  })
);

router.post(
  '/reset-password',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { token, newPassword } = resetPasswordSchema.parse(req.body);
    const tokenHash = hashResetToken(token);
    const admin = await AdminUser.findOne({
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { $gt: new Date() },
      status: 'active',
    }).select('+passwordHash +resetTokenHash +resetTokenExpiresAt');

    if (!admin) {
      throw new AppError(400, 'Reset link is invalid or has expired. Please request a new password reset.');
    }

    admin.passwordHash = await AdminUser.hashPassword(newPassword);
    admin.resetTokenHash = undefined;
    admin.resetTokenExpiresAt = undefined;
    admin.failedAttempts = 0;
    admin.lockUntil = undefined;
    admin.tokenVersion = (admin.tokenVersion || 0) + 1;
    await admin.save();

    clearSessionCookie(res);
    await logAdminAction({ admin, action: 'ADMIN_PASSWORD_RESET_COMPLETED', targetType: 'AdminUser', targetId: admin._id, req });
    res.json({ message: 'Password reset successfully. You can now sign in with your new password.' });
  })
);

module.exports = router;
