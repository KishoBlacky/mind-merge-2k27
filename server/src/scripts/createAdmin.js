/* Usage: npm run create-admin -- "Name" email@example.com "StrongPassword123" [superadmin|coordinator] */
const { assertEnv } = require('../config/env');
const { connectDB } = require('../config/db');
const { AdminUser } = require('../models');

(async () => {
  const [name, email, password, role = 'coordinator'] = process.argv.slice(2);
  if (!name || !email || !password) {
    console.error('Usage: npm run create-admin -- "Name" email@example.com "Password" [superadmin|coordinator]');
    process.exit(1);
  }
  if (password.length < 10) throw new Error('Password must be at least 10 characters.');
  if (!['superadmin', 'coordinator'].includes(role)) throw new Error('Role must be superadmin or coordinator.');
  assertEnv();
  await connectDB();
  await AdminUser.create({ name, email, passwordHash: await AdminUser.hashPassword(password), role });
  console.log(`Created ${role}: ${email}`);
  process.exit(0);
})().catch((e) => {
  console.error(e.code === 11000 ? 'An admin with that email already exists.' : e.message);
  process.exit(1);
});
