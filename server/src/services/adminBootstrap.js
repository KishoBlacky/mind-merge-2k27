const { env } = require('../config/env');
const { AdminUser } = require('../models');

/**
 * Creates the initial superadmin from ADMIN_EMAIL / ADMIN_PASSWORD only if no admin account exists yet.
 * Never overwrites existing admin accounts and never prints passwords in logs.
 */
async function ensureInitialAdmin() {
  const count = await AdminUser.countDocuments();
  if (count > 0) return { created: false, reason: 'existing_admin_present' };

  const { name, email, password } = env.admin;
  if (env.isPlaceholder(email) || env.isPlaceholder(password)) {
    console.warn('[auth] No admin account exists. Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env to create the initial admin.');
    return { created: false, reason: 'missing_credentials' };
  }
  if (password.length < 10) {
    console.warn('[auth] Initial admin skipped: ADMIN_PASSWORD must be at least 10 characters.');
    return { created: false, reason: 'weak_password' };
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const passwordHash = await AdminUser.hashPassword(password);
  await AdminUser.create({
    name: name || 'Symposium Admin',
    email: normalizedEmail,
    passwordHash,
    role: 'superadmin',
    status: 'active',
  });
  console.log(`[auth] Initial superadmin account created for ${normalizedEmail}`);
  return { created: true, email: normalizedEmail };
}

module.exports = { ensureInitialAdmin };
