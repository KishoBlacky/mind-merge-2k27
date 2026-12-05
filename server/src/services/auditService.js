const { AdminAuditLog } = require('../models');

/** Records key admin actions (auth, payment verification, participation updates) without blocking workflows. */
async function logAdminAction({ admin, action, targetType, targetId, details, req }) {
  try {
    await AdminAuditLog.create({
      admin: admin?._id,
      adminId: admin?.adminId,
      adminEmail: admin?.email,
      adminName: admin?.name,
      action,
      targetType,
      targetId: targetId ? String(targetId) : undefined,
      details,
      ip: req ? req.ip : undefined,
    });
  } catch (err) {
    console.error('[audit] failed to record action:', action, err.message);
  }
}

module.exports = { logAdminAction };
