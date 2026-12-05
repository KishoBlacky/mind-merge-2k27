const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const { env } = require('../config/env');

const LOGO = path.join(__dirname, '..', '..', 'assets', 'logo-email.png');
let transporter;

function getTransporter() {
  if (!env.smtpConfigured) {
    throw new Error('SMTP is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS and EMAIL_FROM in the server environment.');
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      ...(env.smtp.allowInsecure ? { ignoreTLS: true, tls: { rejectUnauthorized: false } } : {}),
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
    });
  }
  return transporter;
}

/** Sends one email. Throws if SMTP is missing or the server rejects the message. */
async function sendMail({ to, subject, html, text, attachments = [] }) {
  // Email header logo is embedded (cid) so it shows even when remote images are blocked.
  const inline = html && html.includes('cid:mm-logo') && fs.existsSync(LOGO)
    ? [{ filename: 'mind-merge-logo.png', path: LOGO, cid: 'mm-logo', contentDisposition: 'inline' }]
    : [];
  const info = await getTransporter().sendMail({
    from: env.smtp.from,
    replyTo: env.smtp.replyTo,
    to,
    subject,
    html,
    text,
    attachments: [...attachments, ...inline],
  });
  if (info.rejected && info.rejected.length) {
    throw new Error(`Recipient rejected by mail server: ${info.rejected.join(', ')}`);
  }
  return info;
}

module.exports = { sendMail };
