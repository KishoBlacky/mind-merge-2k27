const path = require('path');
require('dotenv').config();

const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

const bool = (v, d = false) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');
const isPlaceholder = (v) => !v || /CHANGE_ME/i.test(v);

const rawOrigins = [process.env.CLIENT_ORIGINS, process.env.CLIENT_URL]
  .filter(Boolean)
  .join(',');

const clientOrigins = [
  ...new Set(
    (rawOrigins || 'http://localhost:5173')
      .split(',')
      .map((s) => s.trim().replace(/\/$/, ''))
      .filter(Boolean)
  ),
];

const maxUploadMb = Math.max(1, Math.min(20, Number(process.env.MAX_UPLOAD_MB) || 5));

const env = {
  isProd,
  isTest,
  port: Number(process.env.PORT) || 5000,
  trustProxy: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : 0,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  clientOrigins,
  smtp: {
    host: process.env.SMTP_HOST || process.env.EMAIL_HOST,
    port: Number(process.env.SMTP_PORT || process.env.EMAIL_PORT) || 465,
    secure: bool(process.env.SMTP_SECURE, Number(process.env.SMTP_PORT || process.env.EMAIL_PORT || 465) === 465),
    user: process.env.SMTP_USER || process.env.EMAIL_USER,
    pass: process.env.SMTP_PASS || process.env.EMAIL_PASS,
    from: process.env.EMAIL_FROM || process.env.SMTP_FROM,
    replyTo: process.env.EMAIL_REPLY_TO || undefined,
    // Lets automated tests talk to a local, non-TLS SMTP server.
    allowInsecure: bool(process.env.SMTP_ALLOW_INSECURE, false),
  },
  upi: {
    id: process.env.UPI_ID || 'dharshanakumar18-1@okaxis',
    payeeName: process.env.UPI_PAYEE_NAME || 'Mind Merge 2K27',
  },
  payment: {
    enabled: bool(process.env.PAYMENT_ENABLED, true),
    ugQrImage: process.env.UG_QR_IMAGE || '/qr/ug-payment-qr.jpg',
    pgQrImage: process.env.PG_QR_IMAGE || '/qr/pg-payment-qr.jpg',
    ugFeeOnline: process.env.UG_FEE_ONLINE ? Number(process.env.UG_FEE_ONLINE) : null,
    pgFeeOnline: process.env.PG_FEE_ONLINE ? Number(process.env.PG_FEE_ONLINE) : null,
    verificationApiUrl: process.env.PAYMENT_VERIFICATION_API_URL || '',
    verificationApiKey: process.env.PAYMENT_VERIFICATION_API_KEY || '',
    verificationApiSecret: process.env.PAYMENT_VERIFICATION_API_SECRET || '',
    verificationTimeoutMs: Math.max(1000, Number(process.env.PAYMENT_VERIFICATION_TIMEOUT_MS) || 8000),
    webhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || '',
  },
  upload: {
    maxFileSizeMb: maxUploadMb,
    maxFileSizeBytes: maxUploadMb * 1024 * 1024,
    dir: process.env.UPLOAD_DIR
      ? path.resolve(process.env.UPLOAD_DIR)
      : path.resolve(__dirname, '..', '..', 'uploads', 'payment-screenshots'),
    cloudinary: {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
      apiKey: process.env.CLOUDINARY_API_KEY || '',
      apiSecret: process.env.CLOUDINARY_API_SECRET || '',
      folder: process.env.CLOUDINARY_FOLDER || 'mind-merge-2k27/payment-screenshots',
      apiBaseUrl: process.env.CLOUDINARY_API_BASE_URL || 'https://api.cloudinary.com/v1_1',
    },
  },
  admin: {
    name: process.env.ADMIN_NAME || 'Symposium Admin',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    notifyEmail: process.env.ADMIN_NOTIFY_EMAIL || '',
  },
  isPlaceholder,
};

env.smtpConfigured = Boolean(
  !isPlaceholder(env.smtp.host) && !isPlaceholder(env.smtp.user) && !isPlaceholder(env.smtp.pass) && !isPlaceholder(env.smtp.from)
);
env.upiConfigured = Boolean(env.upi.id) && !isPlaceholder(env.upi.id);
env.paymentEnabled = env.payment.enabled;
env.cloudinaryConfigured = Boolean(
  !isPlaceholder(env.upload.cloudinary.cloudName) &&
    !isPlaceholder(env.upload.cloudinary.apiKey) &&
    !isPlaceholder(env.upload.cloudinary.apiSecret)
);

function assertEnv() {
  const problems = [];
  if (isPlaceholder(env.mongoUri)) problems.push('MONGODB_URI is missing or still a placeholder.');
  if (!env.jwtSecret || env.jwtSecret.length < 32 || isPlaceholder(env.jwtSecret))
    problems.push('JWT_SECRET must be set to a random string of at least 32 characters.');
  if (problems.length) {
    throw new Error('Invalid server configuration:\n - ' + problems.join('\n - '));
  }
  if (!env.smtpConfigured) {
    console.warn(
      '[config] SMTP is not configured. Registration and payment emails will be recorded as "failed" until SMTP_* variables are set.'
    );
  }
}

module.exports = { env, assertEnv };
