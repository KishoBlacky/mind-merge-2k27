const mongoose = require('mongoose');
const { assertEnv } = require('../config/env');
const { connectDB } = require('../config/db');
const { AdminUser } = require('../models');
const { loginSchema } = require('../utils/schemas');

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    if (!input.isTTY || typeof input.setRawMode !== 'function') {
      reject(new Error('Run this command in an interactive terminal.'));
      return;
    }

    process.stdout.write(prompt);
    input.setRawMode(true);
    input.resume();
    let value = '';

    const cleanup = () => {
      input.setRawMode(false);
      input.pause();
      input.removeListener('data', onData);
      process.stdout.write('\n');
    };

    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') {
          cleanup();
          reject(new Error('Password reset cancelled.'));
          return;
        }
        if (char === '\r' || char === '\n') {
          cleanup();
          resolve(value);
          return;
        }
        if (char === '\u0008' || char === '\u007f') {
          value = value.slice(0, -1);
        } else {
          value += char;
        }
      }
    };

    input.on('data', onData);
  });
}

function validatePassword(password) {
  if (password.length < 10 || password.length > 200) {
    throw new Error('Password must be between 10 and 200 characters.');
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    throw new Error('Password must include a lowercase letter, an uppercase letter, and a number.');
  }
}

async function main() {
  const [existingEmailArg, newEmailArg] = process.argv.slice(2);
  const existingEmail = existingEmailArg?.trim().toLowerCase();
  if (!existingEmail) {
    throw new Error('Usage: npm run reset-admin -- existing-email@example.com [new-email@example.com]');
  }

  let newEmail = existingEmail;
  if (newEmailArg) {
    const parsedEmail = loginSchema.shape.email.safeParse(newEmailArg);
    if (!parsedEmail.success) throw new Error('The new email address is invalid.');
    newEmail = parsedEmail.data;
  }

  assertEnv();
  await connectDB();
  const admin = await AdminUser.findOne({ email: existingEmail });
  if (!admin) throw new Error('No admin account exists with that email.');
  if (newEmail !== existingEmail && (await AdminUser.exists({ email: newEmail }))) {
    throw new Error('Another admin account already uses the new email address.');
  }

  const password = await readHidden('New password: ');
  const confirmation = await readHidden('Confirm password: ');
  if (password !== confirmation) throw new Error('Passwords do not match.');
  validatePassword(password);

  admin.email = newEmail;
  admin.passwordHash = await AdminUser.hashPassword(password);
  admin.failedAttempts = 0;
  admin.lockUntil = undefined;
  await admin.save();
  console.log('Admin email and password updated successfully.');
}

main()
  .catch((error) => {
    console.error(error.code === 11000 ? 'Another admin account already uses the new email address.' : error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
