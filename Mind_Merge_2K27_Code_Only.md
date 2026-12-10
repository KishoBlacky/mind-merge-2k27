### `.gitignore`

```text
node_modules/
dist/
.env
.env.local
*.log
server/uploads/
uploads/
```

### `server/.env.example`

```dotenv
# ─────────────────────────────────────────────────────────────
# Mind Merge 2K27 – server environment variables
# Copy this file to ".env" and replace every value marked CHANGE_ME.
# NEVER commit the real .env file.
# ─────────────────────────────────────────────────────────────

NODE_ENV=development
PORT=5000

# Number of reverse proxies in front of the API (Render = 1). Needed for correct rate limiting.
TRUST_PROXY=1

# ── Database (MongoDB Atlas) ─────────────────────────────────
# Atlas → Database → Connect → Drivers → copy the connection string.
MONGODB_URI=mongodb+srv://CHANGE_ME_USER:CHANGE_ME_PASSWORD@CHANGE_ME_CLUSTER.mongodb.net/mindmerge2k27?retryWrites=true&w=majority

# ── Auth ─────────────────────────────────────────────────────
# At least 32 random characters. Generate one with:
#   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
JWT_SECRET=CHANGE_ME_TO_A_LONG_RANDOM_STRING_OF_AT_LEAST_32_CHARS
JWT_EXPIRES_IN=12h

# First admin account, created by "npm run seed" (or "npm run create-admin").
ADMIN_NAME=Symposium Admin
ADMIN_EMAIL=CHANGE_ME_admin@example.com
ADMIN_PASSWORD=CHANGE_ME_Use_A_Strong_Password_12+

# ── CORS ─────────────────────────────────────────────────────
# Frontend URL(s) allowed to call this API (CLIENT_URL or comma-separated CLIENT_ORIGINS).
CLIENT_URL=http://localhost:5173
CLIENT_ORIGINS=http://localhost:5173

# ── Email (SMTP) ─────────────────────────────────────────────
# Works with any SMTP provider (Gmail app password, Brevo, SendGrid, Zoho, AWS SES ...).
# Leave as CHANGE_ME until SMTP is ready; registration and payments still work without SMTP.
SMTP_HOST=CHANGE_ME_smtp.example.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=CHANGE_ME_smtp_username
SMTP_PASS=CHANGE_ME_smtp_password
SMTP_FROM="Mind Merge 2K27 <CHANGE_ME_noreply@example.com>"
EMAIL_FROM="Mind Merge 2K27 <CHANGE_ME_noreply@example.com>"
# Where student replies go (optional)
EMAIL_REPLY_TO=

# ── Payment & QR Codes ───────────────────────────────────────
PAYMENT_ENABLED=true
# Place your UG and PG QR code images in client/public/qr/ or set custom paths/URLs here.
UG_QR_IMAGE=/qr/ug-payment-qr.png
PG_QR_IMAGE=/qr/pg-payment-qr.png
# Configurable online registration fees (defaults to flyer values: UG=100, PG=150)
UG_FEE_ONLINE=100
PG_FEE_ONLINE=150
# Optional UPI ID (if set, also enables UPI deep-link fallback)
UPI_ID=
UPI_PAYEE_NAME=Nandha Business School

# ── Payment Screenshot Uploads ───────────────────────────────
MAX_UPLOAD_MB=5
# Local development storage path (outside client/public so screenshots are never publicly exposed)
# UPLOAD_DIR=./uploads/payment-screenshots
```

### `server/package.json`

```json
{
  "name": "mind-merge-2k27-server",
  "version": "1.0.0",
  "private": true,
  "description": "Mind Merge 2K27 symposium API",
  "main": "src/server.js",
  "engines": {
    "node": ">=18"
  },
  "scripts": {
    "start": "node src/server.js",
    "dev": "node --watch src/server.js",
    "seed": "node src/scripts/seed.js",
    "create-admin": "node src/scripts/createAdmin.js",
    "reset-admin": "node src/scripts/resetAdminPassword.js",
    "test": "node --test --test-concurrency=1 test/workflow.test.js"
  },
  "dependencies": {
    "@fontsource/great-vibes": "^5.0.8",
    "@fontsource/outfit": "^5.0.8",
    "@fontsource/poppins": "^5.3.0",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.6",
    "dotenv": "^16.6.1",
    "exceljs": "^4.4.0",
    "express": "^4.22.3",
    "express-rate-limit": "^7.5.1",
    "helmet": "^7.2.0",
    "jsonwebtoken": "^9.0.3",
    "mongoose": "^8.24.11",
    "morgan": "^1.10.0",
    "multer": "^2.0.1",
    "nodemailer": "^10.6.1",
    "pdfkit": "^0.15.2",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "mailparser": "^3.15.0",
    "mongodb-memory-server": "^10.1.4",
    "nodemon": "^3.1.4",
    "smtp-server": "^3.21.7"
  },
  "directories": {
    "test": "test"
  }
}
```

### `server/src/app.js`

```js
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { env } = require('./config/env');
const { globalLimiter } = require('./middleware/rateLimits');
const { notFound, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.trustProxy) app.set('trust proxy', env.trustProxy);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // No Origin header = same-origin or a server-to-server call (curl, health checks).
        if (!origin || env.clientOrigins.includes(origin)) return cb(null, true);
        cb(new Error('Not allowed by CORS'));
      },
      exposedHeaders: ['Content-Disposition'],
      maxAge: 600,
    })
  );
  if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));
  app.use(express.json({ limit: '20kb' }));
  app.use('/api', globalLimiter);

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/public', require('./routes/public'));
  app.use('/api/admin/auth', require('./routes/adminAuth'));
  app.use('/api/admin', require('./routes/admin'));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
```

### `server/src/config/db.js`

```js
const mongoose = require('mongoose');
const { env } = require('./env');

mongoose.set('strictQuery', true);

async function connectDB(uri = env.mongoUri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  // Make sure unique indexes exist before the first request (they enforce duplicate prevention).
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  return mongoose.connection;
}

module.exports = { connectDB };
```

### `server/src/config/env.js`

```js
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
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 465,
    secure: bool(process.env.SMTP_SECURE, true),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.EMAIL_FROM || process.env.SMTP_FROM,
    replyTo: process.env.EMAIL_REPLY_TO || undefined,
    // Lets automated tests talk to a local, non-TLS SMTP server.
    allowInsecure: bool(process.env.SMTP_ALLOW_INSECURE, false),
  },
  upi: {
    id: process.env.UPI_ID || '',
    payeeName: process.env.UPI_PAYEE_NAME || 'Nandha Business School',
  },
  payment: {
    enabled: bool(process.env.PAYMENT_ENABLED, true),
    ugQrImage: process.env.UG_QR_IMAGE || '/qr/ug-payment-qr.png',
    pgQrImage: process.env.PG_QR_IMAGE || '/qr/pg-payment-qr.png',
    ugFeeOnline: process.env.UG_FEE_ONLINE ? Number(process.env.UG_FEE_ONLINE) : null,
    pgFeeOnline: process.env.PG_FEE_ONLINE ? Number(process.env.PG_FEE_ONLINE) : null,
  },
  upload: {
    maxFileSizeMb: maxUploadMb,
    maxFileSizeBytes: maxUploadMb * 1024 * 1024,
    dir: process.env.UPLOAD_DIR
      ? path.resolve(process.env.UPLOAD_DIR)
      : path.resolve(__dirname, '..', '..', 'uploads', 'payment-screenshots'),
  },
  admin: {
    name: process.env.ADMIN_NAME || 'Symposium Admin',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  },
  isPlaceholder,
};

env.smtpConfigured = Boolean(
  !isPlaceholder(env.smtp.host) && !isPlaceholder(env.smtp.user) && !isPlaceholder(env.smtp.pass) && !isPlaceholder(env.smtp.from)
);
env.upiConfigured = Boolean(env.upi.id) && !isPlaceholder(env.upi.id);
env.paymentEnabled = env.payment.enabled;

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
```

### `server/src/config/fees.js`

```js
const S = require('./symposium');
const { env } = require('./env');

/** Returns effective online and on-spot fees, allowing env overrides without hardcoding in components. */
function getFees() {
  const ugOnline = Number.isFinite(env.payment.ugFeeOnline) && env.payment.ugFeeOnline >= 0 ? env.payment.ugFeeOnline : S.fees.online.UG;
  const pgOnline = Number.isFinite(env.payment.pgFeeOnline) && env.payment.pgFeeOnline >= 0 ? env.payment.pgFeeOnline : S.fees.online.PG;
  return {
    online: { UG: ugOnline, PG: pgOnline },
    onSpot: { ...S.fees.onSpot },
  };
}

module.exports = { getFees };
```

### `server/src/config/symposium.js`

```js
/**
 * Single source of truth for everything that comes from the Mind Merge 2K27 flyer.
 * Nothing here is invented: every value is read off the flyer.
 * Items the flyer does not provide (event rules, descriptions, per-event coordinators)
 * are left empty and can be filled in from the admin dashboard.
 */
module.exports = {
  name: 'Mind Merge 2K27',
  shortName: 'Mind Merge',
  edition: '2027',
  tagline: 'Think Together, Lead Tomorrow – 2027',
  subtitle: 'National Level Talent Fest',
  audience: 'For UG and PG students',

  college: {
    name: 'Nandha Engineering College (Autonomous)',
    place: 'Erode, Tamil Nadu',
    affiliation:
      'Affiliated to Anna University, Chennai, Approved by AICTE, New Delhi, Accredited by NBA & NAAC with A+ Grade',
    website: 'https://www.nandhaengg.org',
    websiteLabel: 'www.nandhaengg.org',
    motto: 'Rising Higher Everyday',
  },
  department: { name: 'Nandha Business School', short: 'NBS' },

  // Thursday, 21 January 2027. Registration desk opens at 09:30 AM IST.
  dateISO: '2027-01-21',
  startsAt: '2027-01-21T09:30:00+05:30',
  dateLabel: 'Thursday, 21 January 2027',
  dateLong: '21 January 2027',
  venue: 'Placement Auditorium',
  registrationTime: '09:30 AM',

  // Fees in INR, straight from the flyer.
  fees: {
    online: { UG: 100, PG: 150 },
    onSpot: { UG: 150, PG: 200 },
  },
  perks: ['Certificate', 'Refreshment', 'Lunch'],
  prizes: 'Attractive cash prizes',

  contacts: {
    studentCoordinators: [
      { name: 'Mr. T. E. Kishore', role: 'Secretary', phone: '93457 66711' },
      { name: 'Ms. M. G. Indhu', role: 'Joint Secretary', phone: '93441 81830' },
      { name: 'Ms. V. Dharshana', role: 'Treasurer', phone: '99945 72292' },
      { name: 'Mr. S. Parthiban', role: 'Joint Treasurer', phone: '90803 86804' },
    ],
    convenors: [
      { name: 'Prof. Dr. V. Manimegalai', role: 'Convenor, NBS', phone: '98656 33336' },
      { name: 'Prof. Dr. K. Arulini', role: 'Convenor, NBS', phone: '99766 55564' },
    ],
    head: { name: 'Dr. T. P. Saravanan', role: 'Head, NBS' },
    principal: { name: 'Dr. U. S. Ragupathy', role: 'Principal' },
  },

  // Events exactly as listed on the flyer. category: UG | PG | Common
  events: [
    { name: 'Business Quiz', category: 'UG' },
    { name: 'Best Marketer', category: 'UG' },
    { name: 'Content Creation / Poster / Meme Creation', category: 'UG' },
    { name: 'Best CEO', category: 'PG' },
    { name: 'Business Auction', category: 'PG' },
    { name: 'AdSpark', category: 'PG' },
    { name: 'Corporate Walk', category: 'Common' },
    { name: 'Cultural Group Dance', category: 'Common' },
    { name: 'IPL Auction', category: 'Common' },
  ],
};
```

### `server/src/middleware/auth.js`

```js
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { AdminUser } = require('../models');
const { AppError, asyncHandler } = require('../utils/helpers');

const signToken = (admin) =>
  jwt.sign({ sub: String(admin._id), role: admin.role }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });

const requireAdmin = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError(401, 'Please sign in to continue.');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'Your session has expired. Please sign in again.');
  }
  const admin = await AdminUser.findById(payload.sub);
  if (!admin || admin.status === 'inactive') {
    throw new AppError(401, 'Your session is no longer valid. Please sign in again.');
  }
  req.admin = admin;
  next();
});

const requireRole = (...roles) => (req, res, next) => {
  if (!req.admin || !roles.includes(req.admin.role)) {
    return next(new AppError(403, 'You do not have permission to do this.'));
  }
  next();
};

module.exports = { signToken, requireAdmin, requireRole };
```

### `server/src/middleware/errorHandler.js`

```js
const multer = require('multer');
const { ZodError } = require('zod');
const { env } = require('../config/env');

function notFound(req, res) {
  res.status(404).json({ message: 'Route not found.' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const msg = `Payment screenshot is too large. Maximum allowed size is ${env.upload.maxFileSizeMb} MB.`;
      return res.status(413).json({ message: msg, errors: { screenshot: msg } });
    }
    return res.status(400).json({ message: 'Invalid file upload.', errors: { screenshot: err.message } });
  }
  if (err instanceof ZodError) {
    const errors = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_';
      if (!errors[key]) errors[key] = issue.message;
    }
    return res.status(400).json({ message: 'Please correct the highlighted fields.', errors });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Malformed JSON body.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request body too large.' });
  if (err.message === 'Not allowed by CORS') return res.status(403).json({ message: 'Origin not allowed.' });
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid identifier.' });

  const status = err.status || 500;
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({
    message: status >= 500 && env.isProd ? 'Something went wrong on our side. Please try again.' : err.message,
    ...(err.errors ? { errors: err.errors } : {}),
    ...(err.code && typeof err.code === 'string' ? { code: err.code } : {}),
  });
}

module.exports = { notFound, errorHandler };
```

### `server/src/middleware/rateLimits.js`

```js
const rateLimit = require('express-rate-limit');

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message },
  });

const isTest = process.env.NODE_ENV === 'test';
const big = 100000;

module.exports = {
  globalLimiter: make(15 * 60 * 1000, isTest ? big : 600, 'Too many requests. Please try again in a few minutes.'),
  registerLimiter: make(60 * 60 * 1000, isTest ? big : 20, 'Too many registration attempts from this network. Please try again later.'),
  statusLookupLimiter: make(15 * 60 * 1000, isTest ? big : 40, 'Too many status checks. Please wait a few minutes and try again.'),
  loginLimiter: make(15 * 60 * 1000, isTest ? big : 10, 'Too many sign-in attempts. Please wait 15 minutes and try again.'),
};
```

### `server/src/middleware/upload.js`

```js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { env } = require('../config/env');
const { AppError } = require('../utils/helpers');

const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png']);
const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png']);

const uploadScreenshotMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.upload.maxFileSizeBytes,
    files: 1,
  },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (!ALLOWED_EXT.has(ext) || !ALLOWED_MIME.has(mime)) {
      return cb(
        new AppError(400, 'Invalid file type. Only JPG, JPEG, and PNG payment screenshots are allowed.', {
          errors: { screenshot: 'Only JPG, JPEG, and PNG images are allowed.' },
        })
      );
    }
    cb(null, true);
  },
}).single('screenshot');

/** Inspects magic bytes so disguised executables or renamed non-images are rejected before writing to disk. */
function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mimeType: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: '.png', mimeType: 'image/png' };
  }
  return null;
}

async function saveScreenshotFile(file) {
  if (!file || !file.buffer) {
    throw new AppError(400, 'Upload your payment screenshot (JPG, JPEG, or PNG).', {
      errors: { screenshot: 'Upload your payment screenshot.' },
    });
  }
  const detected = detectImageType(file.buffer);
  if (!detected) {
    throw new AppError(400, 'Invalid image file. Upload a genuine JPG, JPEG, or PNG screenshot.', {
      errors: { screenshot: 'File content is not a valid JPG or PNG image.' },
    });
  }

  await fs.promises.mkdir(env.upload.dir, { recursive: true });
  const filename = `pay-${crypto.randomUUID()}${detected.ext}`;
  const fullPath = path.join(env.upload.dir, filename);
  await fs.promises.writeFile(fullPath, file.buffer, { flag: 'wx' });

  return {
    filename,
    originalName: String(file.originalname || filename).slice(0, 120),
    mimeType: detected.mimeType,
    size: file.size,
    storage: 'local',
    relativePath: filename,
  };
}

async function removeScreenshotFile(relativePath) {
  if (!relativePath) return;
  try {
    const safeName = path.basename(relativePath);
    const fullPath = path.join(env.upload.dir, safeName);
    await fs.promises.unlink(fullPath);
  } catch {
    // Best-effort cleanup
  }
}

function resolveScreenshotPath(relativePath) {
  if (!relativePath) return null;
  const baseDir = path.resolve(env.upload.dir);
  const safeName = path.basename(relativePath);
  const resolved = path.resolve(baseDir, safeName);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

module.exports = {
  uploadScreenshotMiddleware,
  saveScreenshotFile,
  removeScreenshotFile,
  resolveScreenshotPath,
};
```

### `server/src/models/AdminAuditLog.js`

```js
const mongoose = require('mongoose');

const adminAuditLogSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser', index: true },
    adminId: { type: String, trim: true },
    adminEmail: { type: String, trim: true },
    adminName: { type: String, trim: true },
    action: { type: String, required: true, index: true },
    targetType: { type: String, trim: true },
    targetId: { type: String, trim: true },
    details: { type: mongoose.Schema.Types.Mixed },
    ip: { type: String, trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AdminAuditLog', adminAuditLogSchema);
```

### `server/src/models/AdminUser.js`

```js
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
    failedAttempts: { type: Number, default: 0 },
    lockUntil: Date,
    lastLoginAt: Date,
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
```

### `server/src/models/Certificate.js`

```js
const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema(
  {
    // One certificate per registration, enforced by the unique index (prevents duplicates).
    registration: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true, unique: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    certificateId: { type: String, required: true, unique: true },
    // Snapshot of what is printed, so the PDF can be regenerated identically later.
    snapshot: {
      studentName: String,
      college: String,
      eventName: String,
      symposiumDate: String,
    },
    generatedAt: { type: Date, default: Date.now },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    email: {
      status: { type: String, enum: ['pending', 'sending', 'sent', 'failed'], default: 'pending', index: true },
      to: String,
      attempts: { type: Number, default: 0 },
      lockedAt: Date,
      sentAt: Date,
      lastError: String,
      resendCount: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Certificate', certificateSchema);
```

### `server/src/models/Event.js`

```js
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
```

### `server/src/models/index.js`

```js
module.exports = {
  Student: require('./Student'),
  Payment: require('./Payment'),
  Event: require('./Event'),
  Registration: require('./Registration'),
  ParticipationStatus: require('./ParticipationStatus'),
  Certificate: require('./Certificate'),
  AdminUser: require('./AdminUser'),
  AdminAuditLog: require('./AdminAuditLog'),
};
```

### `server/src/models/ParticipationStatus.js`

```js
const mongoose = require('mongoose');

const STATUSES = ['registered', 'attended', 'completed', 'not_completed'];

const participationSchema = new mongoose.Schema(
  {
    registration: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true, unique: true },
    status: { type: String, enum: STATUSES, default: 'registered', index: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    history: [
      {
        _id: false,
        status: { type: String, enum: STATUSES },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

const Model = mongoose.model('ParticipationStatus', participationSchema);
Model.STATUSES = STATUSES;
module.exports = Model;
```

### `server/src/models/Payment.js`

```js
const mongoose = require('mongoose');

const PAYMENT_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];

const historyEntrySchema = new mongoose.Schema(
  {
    action: { type: String, enum: ['SUBMITTED', 'APPROVED', 'REJECTED'], required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    byName: { type: String, trim: true },
    byEmail: { type: String, trim: true },
    at: { type: Date, default: Date.now },
    reason: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    paymentId: { type: String, required: true, unique: true, trim: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    registrations: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Registration' }],
    registrationIds: [{ type: String, trim: true }],
    category: { type: String, enum: ['UG', 'PG'], required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    transactionId: { type: String, trim: true, uppercase: true, sparse: true, unique: true },
    screenshot: {
      filename: { type: String, trim: true },
      originalName: { type: String, trim: true },
      mimeType: { type: String, trim: true },
      size: { type: Number, min: 0 },
      storage: { type: String, enum: ['local', 'cloud'], default: 'local' },
      relativePath: { type: String, trim: true },
    },
    submittedAt: { type: Date, default: Date.now, index: true },
    status: { type: String, enum: PAYMENT_STATUSES, default: 'PENDING', index: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    verifiedAt: Date,
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    verificationHistory: { type: [historyEntrySchema], default: [] },
    emailNotification: {
      status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
      lastType: { type: String, trim: true },
      sentAt: Date,
      error: String,
    },
  },
  { timestamps: true }
);

paymentSchema.index({ registrationIds: 1 });

const Payment = mongoose.model('Payment', paymentSchema);
Payment.STATUSES = PAYMENT_STATUSES;
module.exports = Payment;
```

### `server/src/models/Registration.js`

```js
const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema(
  {
    // Human friendly ID shown to the student, e.g. MM27-7K3Q9XZA
    registrationId: { type: String, required: true, unique: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    confirmationEmail: {
      status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
      sentAt: Date,
      error: String,
    },
  },
  { timestamps: true }
);

// A student can register for an event only once.
registrationSchema.index({ student: 1, event: 1 }, { unique: true });

module.exports = mongoose.model('Registration', registrationSchema);
```

### `server/src/models/Student.js`

```js
const mongoose = require('mongoose');

const paymentSummarySchema = new mongoose.Schema(
  {
    paymentRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    paymentId: { type: String, trim: true },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    transactionRef: { type: String, trim: true, uppercase: true },
    screenshotPath: { type: String, trim: true },
    submittedAt: Date,
    note: { type: String, trim: true, maxlength: 500 },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    verifiedAt: Date,
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    rejectedAt: Date,
    rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
  },
  { _id: false }
);

const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    rollNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
    mobileNumber: { type: String, trim: true, maxlength: 20, default: '' },
    college: { type: String, required: true, trim: true, maxlength: 120 },
    // Normalised college name, used so "ABC College" and "abc  college" count as one college.
    collegeKey: { type: String, required: true, index: true },
    department: { type: String, trim: true, maxlength: 100, default: '' },
    yearOfStudy: { type: String, trim: true, maxlength: 30, default: '' },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120, unique: true },
    level: { type: String, enum: ['UG', 'PG'], required: true, index: true },
    payment: { type: paymentSummarySchema, required: true },
  },
  { timestamps: true }
);

// One student per roll number within a college.
studentSchema.index({ rollNumber: 1, collegeKey: 1 }, { unique: true });
studentSchema.index({ name: 1 });

studentSchema.statics.collegeKeyOf = (college) => String(college).toLowerCase().replace(/\s+/g, ' ').trim();

module.exports = mongoose.model('Student', studentSchema);
```

### `server/src/routes/admin.js`

```js
const fs = require('fs');
const express = require('express');
const { Student, Payment, Event, Registration, ParticipationStatus } = require('../models');
const { asyncHandler, AppError, isDuplicateKey } = require('../utils/helpers');
const sch = require('../utils/schemas');
const { requireAdmin, requireRole } = require('../middleware/auth');
const { resolveScreenshotPath } = require('../middleware/upload');
const { listRegistrations, getStats, hydrate } = require('../services/adminQueries');
const {
  listPayments,
  approvePayment,
  rejectPayment,
  ensurePaymentForStudent,
} = require('../services/paymentService');
const { logAdminAction } = require('../services/auditService');
const certs = require('../services/certificateService');
const { buildExport } = require('../services/exportService');

const router = express.Router();
router.use(requireAdmin);

// ── Dashboard ───────────────────────────────────────────────
router.get('/stats', asyncHandler(async (req, res) => res.json(await getStats())));

router.get(
  '/colleges',
  asyncHandler(async (req, res) => {
    const rows = await Student.find().select('college collegeKey');
    const map = new Map();
    rows.forEach((s) => map.set(s.collegeKey, s.college));
    res.json({ colleges: [...map.values()].sort((a, b) => a.localeCompare(b)) });
  })
);

// ── Registrations / students ───────────────────────────────
router.get(
  '/registrations',
  asyncHandler(async (req, res) => {
    const q = sch.listQuerySchema.parse(req.query);
    const { total, items } = await listRegistrations(q);
    res.json({ total, page: q.page, limit: q.limit, pages: Math.max(1, Math.ceil(total / q.limit)), items });
  })
);

/** Changes participation status. Marking Completed generates the certificate and emails it. */
async function applyStatus(registrationId, status, admin, req) {
  const part = await ParticipationStatus.findOneAndUpdate(
    { registration: registrationId },
    { $set: { status, updatedBy: admin._id }, $push: { history: { status, by: admin._id, at: new Date() } } },
    { new: true }
  );
  if (!part) throw new AppError(404, 'Registration not found.');
  await logAdminAction({
    admin,
    action: 'PARTICIPATION_UPDATED',
    targetType: 'Registration',
    targetId: registrationId,
    details: { status },
    req,
  });
  let certificateResult = null;
  if (status === 'completed') {
    certificateResult = await certs.issueAndSend(registrationId, admin._id);
  }
  return certificateResult;
}

async function respondWithRegistration(id) {
  const reg = await Registration.findById(id).populate('student').populate('event');
  return (await hydrate([reg]))[0];
}

router.patch(
  '/registrations/:id/status',
  asyncHandler(async (req, res) => {
    const { status } = sch.statusSchema.parse(req.body);
    sch.objectId.parse(req.params.id);
    const result = await applyStatus(req.params.id, status, req.admin, req);
    res.json({
      registration: await respondWithRegistration(req.params.id),
      certificate: result && { created: !!result.created, sent: !!result.sent, error: result.error || null },
    });
  })
);

router.post(
  '/registrations/bulk-status',
  asyncHandler(async (req, res) => {
    const { ids, status } = sch.bulkStatusSchema.parse(req.body);
    const results = [];
    for (const id of ids) {
      try {
        const r = await applyStatus(id, status, req.admin, req);
        results.push({ id, ok: true, emailed: !!(r && r.sent), emailError: r && r.error ? r.error : null });
      } catch (err) {
        results.push({ id, ok: false, error: err.message });
      }
    }
    res.json({
      updated: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
      emailed: results.filter((r) => r.emailed).length,
      emailFailures: results.filter((r) => r.emailError).length,
      results,
    });
  })
);

// ── Payments (dedicated verification workflow + secure screenshot access) ──
router.get(
  '/payments',
  asyncHandler(async (req, res) => {
    const q = sch.paymentListQuerySchema.parse(req.query);
    const { total, items } = await listPayments(q);
    res.json({ total, page: q.page, limit: q.limit, pages: Math.max(1, Math.ceil(total / q.limit)), items });
  })
);

router.get(
  '/payments/:id/screenshot',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const payment = await Payment.findById(req.params.id);
    if (!payment || !payment.screenshot?.relativePath) {
      throw new AppError(404, 'Payment screenshot not found.');
    }
    const filePath = resolveScreenshotPath(payment.screenshot.relativePath);
    if (!filePath || !fs.existsSync(filePath)) {
      throw new AppError(404, 'Screenshot file is missing from storage.');
    }
    res.set({
      'Content-Type': payment.screenshot.mimeType || 'image/png',
      'Content-Disposition': `inline; filename="${payment.paymentId}-screenshot"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.sendFile(filePath);
  })
);

router.post(
  '/payments/:id/approve',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const result = await approvePayment(req.params.id, req.admin, req);
    res.json(result);
  })
);

router.post(
  '/payments/:id/reject',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const { reason } = sch.paymentRejectSchema.parse(req.body);
    const result = await rejectPayment(req.params.id, reason, req.admin, req);
    res.json(result);
  })
);

// Legacy endpoint kept compatible and synced with Payment model
router.patch(
  '/students/:id/payment',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const { status, note } = sch.paymentUpdateSchema.parse(req.body);
    const student = await Student.findById(req.params.id);
    if (!student) throw new AppError(404, 'Student not found.');
    const paymentDoc = await ensurePaymentForStudent(student);

    if (status === 'verified') {
      const result = await approvePayment(paymentDoc._id, req.admin, req);
      const updatedStudent = await Student.findById(student._id);
      return res.json({ payment: updatedStudent.payment, paymentRecord: result.payment });
    }
    if (status === 'rejected') {
      const reason = note && note.trim().length >= 3 ? note.trim() : 'Rejected by administrator.';
      const result = await rejectPayment(paymentDoc._id, reason, req.admin, req);
      const updatedStudent = await Student.findById(student._id);
      return res.json({ payment: updatedStudent.payment, paymentRecord: result.payment });
    }

    student.payment.status = 'pending';
    student.payment.note = note;
    student.payment.verifiedAt = undefined;
    student.payment.verifiedBy = undefined;
    await student.save();
    paymentDoc.status = 'PENDING';
    await paymentDoc.save();
    res.json({ payment: student.payment });
  })
);

// ── Certificates ───────────────────────────────────────────
// Generate (once) and email. Safe to click repeatedly: duplicates are never created or sent.
router.post(
  '/registrations/:id/certificate',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const result = await certs.issueAndSend(req.params.id, req.admin._id);
    res.json({
      registration: await respondWithRegistration(req.params.id),
      created: !!result.created,
      sent: !!result.sent,
      alreadySent: !!result.skipped && result.certificate.email.status === 'sent',
      error: result.error || null,
    });
  })
);

router.post(
  '/certificates/:id/resend',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const result = await certs.resend(req.params.id);
    res.json({
      registration: await respondWithRegistration(result.certificate.registration),
      sent: !!result.sent,
      error: result.error || (result.skipped ? 'A send is already in progress. Try again in a minute.' : null),
    });
  })
);

router.get(
  '/certificates/:id/download',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const { cert, pdf } = await certs.getPdf(req.params.id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="MindMerge2K27-Certificate-${cert.certificateId}.pdf"`,
      'Content-Length': pdf.length,
      'Cache-Control': 'private, no-store',
    });
    res.send(pdf);
  })
);

// ── Events ─────────────────────────────────────────────────
router.get(
  '/events',
  asyncHandler(async (req, res) => {
    const events = await Event.find().sort({ order: 1, name: 1 });
    const counts = await Promise.all(events.map((e) => Registration.countDocuments({ event: e._id })));
    res.json({ events: events.map((e, i) => ({ ...e.toObject(), id: e._id, registrations: counts[i] })) });
  })
);

router.post(
  '/events',
  requireRole('superadmin'),
  asyncHandler(async (req, res) => {
    const data = sch.eventSchema.parse(req.body);
    const slug = Event.slugify(data.name);
    if (!slug) throw new AppError(400, 'Enter a valid event name.');
    try {
      const event = await Event.create({ ...data, slug });
      res.status(201).json({ event });
    } catch (err) {
      if (isDuplicateKey(err)) throw new AppError(409, 'An event with this name already exists.');
      throw err;
    }
  })
);

router.put(
  '/events/:id',
  requireRole('superadmin'),
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const data = sch.eventSchema.parse(req.body);
    // The slug (public URL) stays stable once students have links to it.
    const event = await Event.findByIdAndUpdate(req.params.id, { $set: data }, { new: true, runValidators: true });
    if (!event) throw new AppError(404, 'Event not found.');
    res.json({ event });
  })
);

router.get(
  '/events/:id/registrations',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const q = sch.listQuerySchema.parse({ ...req.query, event: req.params.id });
    const { total, items } = await listRegistrations(q);
    res.json({ total, page: q.page, limit: q.limit, pages: Math.max(1, Math.ceil(total / q.limit)), items });
  })
);

// ── Export ─────────────────────────────────────────────────
router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const format = req.query.format === 'csv' ? 'csv' : 'xlsx';
    const layout = req.query.layout === 'by-event' ? 'by-event' : 'flat';
    const query = sch.listQuerySchema.parse({ ...req.query, page: 1, limit: 200 });
    const file = await buildExport({ format, layout, query });
    res.set({
      'Content-Type': file.contentType,
      'Content-Disposition': `attachment; filename="${file.filename}"`,
      'Cache-Control': 'private, no-store',
    });
    res.send(file.buffer);
  })
);

module.exports = router;
```

### `server/src/routes/adminAuth.js`

```js
const express = require('express');
const bcrypt = require('bcryptjs');
const { AdminUser } = require('../models');
const { asyncHandler, AppError } = require('../utils/helpers');
const { loginSchema, changePasswordSchema } = require('../utils/schemas');
const { signToken, requireAdmin } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimits');
const { logAdminAction } = require('../services/auditService');

const router = express.Router();
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
// Used to spend the same time comparing when the email is unknown (avoids revealing which emails exist).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const publicAdmin = (a) => ({
  id: a._id,
  adminId: a.adminId,
  name: a.name,
  email: a.email,
  role: a.role,
  status: a.status || 'active',
});

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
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
    await logAdminAction({ admin, action: 'ADMIN_LOGIN', targetType: 'AdminUser', targetId: admin._id, req });
    res.json({ token: signToken(admin), admin: publicAdmin(admin) });
  })
);

router.post(
  '/logout',
  requireAdmin,
  asyncHandler(async (req, res) => {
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
    await admin.save();
    await logAdminAction({ admin, action: 'ADMIN_PASSWORD_CHANGED', targetType: 'AdminUser', targetId: admin._id, req });
    res.json({ message: 'Password updated.' });
  })
);

module.exports = router;
```

### `server/src/routes/public.js`

```js
const express = require('express');
const S = require('../config/symposium');
const { env } = require('../config/env');
const { getFees } = require('../config/fees');
const { Event } = require('../models');
const { asyncHandler, AppError } = require('../utils/helpers');
const { registerSchema, paymentStatusLookupSchema } = require('../utils/schemas');
const { registerLimiter, statusLookupLimiter } = require('../middleware/rateLimits');
const { uploadScreenshotMiddleware } = require('../middleware/upload');
const { register } = require('../services/registrationService');
const { lookupStudentPaymentStatus } = require('../services/paymentService');

const router = express.Router();

const publicEvent = (e) => ({
  id: e._id,
  slug: e.slug,
  name: e.name,
  category: e.category,
  description: e.description || '',
  rules: e.rules || [],
  coordinators: e.coordinators || [],
});

router.get('/config', (req, res) => {
  res.json({
    name: S.name,
    subtitle: S.subtitle,
    tagline: S.tagline,
    audience: S.audience,
    college: S.college,
    department: S.department,
    startsAt: S.startsAt,
    dateLabel: S.dateLabel,
    venue: S.venue,
    registrationTime: S.registrationTime,
    fees: getFees(),
    perks: S.perks,
    prizes: S.prizes,
    contacts: S.contacts,
    payment: {
      enabled: env.paymentEnabled,
      upiId: env.upiConfigured ? env.upi.id : null,
      payeeName: env.upi.payeeName,
      qrImages: {
        UG: env.payment.ugQrImage,
        PG: env.payment.pgQrImage,
      },
      maxUploadMb: env.upload.maxFileSizeMb,
      allowedTypes: ['image/jpeg', 'image/png'],
    },
  });
});

router.get(
  '/events',
  asyncHandler(async (req, res) => {
    const events = await Event.find({ isActive: true }).sort({ order: 1, name: 1 });
    res.json({ events: events.map(publicEvent) });
  })
);

router.get(
  '/events/:slug',
  asyncHandler(async (req, res) => {
    const event = await Event.findOne({ slug: String(req.params.slug).toLowerCase(), isActive: true });
    if (!event) throw new AppError(404, 'We could not find that event.');
    res.json({ event: publicEvent(event) });
  })
);

router.post(
  '/registrations',
  registerLimiter,
  uploadScreenshotMiddleware,
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    if (input.website) throw new AppError(400, 'Invalid submission.');
    const { emailDone, message, ...result } = await register(input, req.file || null);
    if (env.isTest) await emailDone; // lets tests observe the final email state deterministically
    res.status(201).json({ message, ...result });
  })
);

router.post(
  '/payment-status',
  statusLookupLimiter,
  asyncHandler(async (req, res) => {
    const input = paymentStatusLookupSchema.parse(req.body);
    const result = await lookupStudentPaymentStatus(input);
    res.json(result);
  })
);

module.exports = router;
```

### `server/src/scripts/createAdmin.js`

```js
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
```

### `server/src/scripts/resetAdminPassword.js`

```js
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
```

### `server/src/scripts/seed.js`

```js
/* Seeds the events from the flyer and the first admin account. Safe to run repeatedly. */
const { env, assertEnv } = require('../config/env');
const { connectDB } = require('../config/db');
const S = require('../config/symposium');
const { Event, AdminUser } = require('../models');

(async () => {
  assertEnv();
  await connectDB();

  let created = 0;
  for (const [i, e] of S.events.entries()) {
    const slug = Event.slugify(e.name);
    // $setOnInsert: never overwrite rules/descriptions an admin has edited.
    const r = await Event.updateOne(
      { slug },
      { $setOnInsert: { slug, name: e.name, category: e.category, order: i + 1, isActive: true, description: '', rules: [], coordinators: [] } },
      { upsert: true }
    );
    if (r.upsertedCount) created++;
  }
  console.log(`Events: ${created} created, ${S.events.length - created} already present.`);

  const { email, password, name } = env.admin;
  if (env.isPlaceholder(email) || env.isPlaceholder(password)) {
    console.log('Admin: skipped (set ADMIN_EMAIL and ADMIN_PASSWORD in .env, then run "npm run seed" again).');
  } else if (password.length < 10) {
    console.log('Admin: skipped (ADMIN_PASSWORD must be at least 10 characters).');
  } else if (await AdminUser.findOne({ email: email.toLowerCase() })) {
    console.log(`Admin: ${email} already exists.`);
  } else {
    await AdminUser.create({ name, email, passwordHash: await AdminUser.hashPassword(password), role: 'superadmin' });
    console.log(`Admin: created superadmin ${email}`);
  }
  process.exit(0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
```

### `server/src/server.js`

```js
const { env, assertEnv } = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');

async function main() {
  assertEnv();
  await connectDB();
  const app = createApp();
  const server = app.listen(env.port, () => console.log(`Mind Merge 2K27 API listening on port ${env.port}`));
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
```

### `server/src/services/adminQueries.js`

```js
const S = require('../config/symposium');
const { Student, Payment, Event, Registration, ParticipationStatus, Certificate } = require('../models');
const { escapeRegex } = require('../utils/helpers');
const { toCanonicalPaymentStatus } = require('./paymentService');

/** Resolves list filters into a Registration query. Joins are done with $in lookups (works on Atlas and any Mongo-compatible DB). */
async function buildRegistrationFilter(q) {
  const filter = {};
  const studentFilter = {};
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    studentFilter.$or = [{ name: rx }, { rollNumber: rx }, { email: rx }, { mobileNumber: rx }, { department: rx }];
  }
  if (q.college) studentFilter.collegeKey = Student.collegeKeyOf(q.college);
  if (q.level) studentFilter.level = q.level;
  if (q.payment) studentFilter['payment.status'] = q.payment;
  if (Object.keys(studentFilter).length) {
    const ids = await Student.find(studentFilter).distinct('_id');
    filter.student = { $in: ids };
  }
  if (q.event) filter.event = q.event;

  const idSets = [];
  if (q.status) idSets.push(await ParticipationStatus.find({ status: q.status }).distinct('registration'));
  if (q.certificate) {
    if (q.certificate === 'none') {
      const withCert = await Certificate.find({}).distinct('registration');
      idSets.push({ not: withCert });
    } else {
      idSets.push(await Certificate.find({ 'email.status': q.certificate }).distinct('registration'));
    }
  }
  const inIds = [];
  const ninIds = [];
  idSets.forEach((s) => (Array.isArray(s) ? inIds.push(s) : ninIds.push(s.not)));
  if (inIds.length || ninIds.length) {
    const cond = {};
    if (inIds.length) {
      const strs = inIds.map((a) => new Set(a.map(String)));
      const inter = [...strs[0]].filter((id) => strs.every((s) => s.has(id)));
      cond.$in = inter;
    }
    if (ninIds.length) cond.$nin = ninIds.flat();
    filter._id = cond;
  }
  return filter;
}

/** Attaches participation, certificate, and payment verification record to each registration. */
async function hydrate(regs) {
  const ids = regs.map((r) => r._id);
  const studentIds = [...new Set(regs.map((r) => r.student && String(r.student._id)).filter(Boolean))];
  const [parts, certs, payments] = await Promise.all([
    ParticipationStatus.find({ registration: { $in: ids } }),
    Certificate.find({ registration: { $in: ids } }),
    Payment.find({ student: { $in: studentIds } }).populate('verifiedBy', 'adminId name email'),
  ]);
  const pMap = new Map(parts.map((p) => [String(p.registration), p]));
  const cMap = new Map(certs.map((c) => [String(c.registration), c]));
  const payMap = new Map(payments.map((p) => [String(p.student), p]));

  return regs.map((r) => {
    const p = pMap.get(String(r._id));
    const c = cMap.get(String(r._id));
    const pay = r.student ? payMap.get(String(r.student._id)) : null;

    return {
      id: r._id,
      registrationId: r.registrationId,
      registeredAt: r.createdAt,
      confirmationEmail: r.confirmationEmail ? r.confirmationEmail.status : 'pending',
      student: r.student && {
        id: r.student._id,
        name: r.student.name,
        rollNumber: r.student.rollNumber,
        mobileNumber: r.student.mobileNumber || '',
        college: r.student.college,
        department: r.student.department || '',
        yearOfStudy: r.student.yearOfStudy || '',
        email: r.student.email,
        level: r.student.level,
        payment: r.student.payment,
      },
      paymentRecord: pay
        ? {
            id: pay._id,
            paymentId: pay.paymentId,
            category: pay.category,
            amount: pay.amount,
            transactionId: pay.transactionId || '',
            status: pay.status,
            submittedAt: pay.submittedAt || pay.createdAt,
            verifiedAt: pay.verifiedAt || null,
            rejectionReason: pay.rejectionReason || '',
            hasScreenshot: Boolean(pay.screenshot && pay.screenshot.relativePath),
            verifiedBy: pay.verifiedBy ? { id: pay.verifiedBy._id, name: pay.verifiedBy.name, email: pay.verifiedBy.email } : null,
            verificationHistory: pay.verificationHistory || [],
          }
        : r.student
          ? {
              id: null,
              paymentId: r.student.payment?.paymentId || null,
              category: r.student.level,
              amount: r.student.payment?.amount || 0,
              transactionId: r.student.payment?.transactionRef || '',
              status: toCanonicalPaymentStatus(r.student.payment?.status),
              submittedAt: r.student.payment?.submittedAt || r.createdAt,
              verifiedAt: r.student.payment?.verifiedAt || r.student.payment?.rejectedAt || null,
              rejectionReason: r.student.payment?.rejectionReason || r.student.payment?.note || '',
              hasScreenshot: Boolean(r.student.payment?.screenshotPath),
              verifiedBy: null,
              verificationHistory: [],
            }
          : null,
      event: r.event && { id: r.event._id, name: r.event.name, slug: r.event.slug, category: r.event.category },
      participation: p ? p.status : 'registered',
      certificate: c
        ? {
            id: c._id,
            certificateId: c.certificateId,
            generatedAt: c.generatedAt,
            emailStatus: c.email.status,
            emailedAt: c.email.sentAt,
            lastError: c.email.lastError,
            attempts: c.email.attempts,
            resendCount: c.email.resendCount,
          }
        : null,
    };
  });
}

async function listRegistrations(q, { paginate = true } = {}) {
  const filter = await buildRegistrationFilter(q);
  const total = await Registration.countDocuments(filter);
  let query = Registration.find(filter).sort({ createdAt: -1 }).populate('student').populate('event');
  if (paginate) query = query.skip((q.page - 1) * q.limit).limit(q.limit);
  const regs = await query;
  return { total, items: await hydrate(regs) };
}

async function getStats() {
  const events = await Event.find().sort({ order: 1 });
  const statuses = ['registered', 'attended', 'completed', 'not_completed'];
  const [
    totalStudents,
    ugStudents,
    pgStudents,
    totalRegistrations,
    ugStudentIds,
    pgStudentIds,
    ...rest
  ] = await Promise.all([
    Student.countDocuments(),
    Student.countDocuments({ level: 'UG' }),
    Student.countDocuments({ level: 'PG' }),
    Registration.countDocuments(),
    Student.find({ level: 'UG' }).distinct('_id'),
    Student.find({ level: 'PG' }).distinct('_id'),
    ...statuses.map((s) => ParticipationStatus.countDocuments({ status: s })),
    Certificate.countDocuments(),
    Certificate.countDocuments({ 'email.status': 'sent' }),
    Certificate.countDocuments({ 'email.status': 'failed' }),
    Student.countDocuments({ 'payment.status': 'pending' }),
    Student.countDocuments({ 'payment.status': 'verified' }),
    Student.countDocuments({ 'payment.status': 'rejected' }),
    Student.find({ 'payment.status': 'verified' }).select('payment.amount'),
  ]);
  const [registered, attended, completed, notCompleted, certsGenerated, certsEmailed, certsFailed, payPending, payVerified, payRejected, verifiedStudents] = rest;

  const [ugRegistrations, pgRegistrations] = await Promise.all([
    ugStudentIds.length ? Registration.countDocuments({ student: { $in: ugStudentIds } }) : 0,
    pgStudentIds.length ? Registration.countDocuments({ student: { $in: pgStudentIds } }) : 0,
  ]);

  const eventWise = await Promise.all(
    events.map(async (e) => {
      const regIds = await Registration.find({ event: e._id }).distinct('_id');
      const done = regIds.length ? await ParticipationStatus.countDocuments({ registration: { $in: regIds }, status: 'completed' }) : 0;
      return { id: e._id, name: e.name, category: e.category, isActive: e.isActive, registrations: regIds.length, completed: done };
    })
  );

  return {
    totalStudents,
    ugStudents,
    pgStudents,
    totalRegistrations,
    ugRegistrations,
    pgRegistrations,
    participation: { registered, attended, completed, notCompleted, pending: registered + attended },
    certificates: { generated: certsGenerated, emailed: certsEmailed, failed: certsFailed },
    payments: {
      pending: payPending,
      approved: payVerified,
      verified: payVerified,
      rejected: payRejected,
      verifiedAmount: verifiedStudents.reduce((sum, s) => sum + (s.payment.amount || 0), 0),
    },
    eventWise,
    symposium: { name: S.name, date: S.dateLabel },
  };
}

module.exports = { listRegistrations, getStats, hydrate };
```

### `server/src/services/auditService.js`

```js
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
```

### `server/src/services/certificatePdf.js`

```js
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const S = require('../config/symposium');

const fontFile = (pkg, file) => require.resolve(`@fontsource/${pkg}/files/${file}`);
const FONTS = {
  regular: fontFile('outfit', 'outfit-latin-400-normal.woff'),
  semibold: fontFile('outfit', 'outfit-latin-600-normal.woff'),
  bold: fontFile('outfit', 'outfit-latin-700-normal.woff'),
  script: fontFile('great-vibes', 'great-vibes-latin-400-normal.woff'),
};

const ASSETS = path.join(__dirname, '..', '..', 'assets');
// Optional images. Drop files with these names in server/assets and they are used automatically.
const maybe = (name) => {
  const p = path.join(ASSETS, name);
  return fs.existsSync(p) ? p : null;
};

const COLORS = { blue: '#1b3fa6', violet: '#5a2d9c', orange: '#f7931e', ink: '#171a3d', muted: '#5b6088', paper: '#fbfbff' };

/**
 * Renders the participation certificate to a PDF Buffer (A4 landscape).
 * @param {{certificateId:string, studentName:string, college:string, eventName:string, symposiumDate:string}} data
 */
function renderCertificate(data) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 0,
      info: {
        Title: `Mind Merge 2K27 Certificate – ${data.studentName}`,
        Author: `${S.department.name}, ${S.college.name}`,
        Subject: `Participation certificate: ${data.eventName}`,
        Keywords: data.certificateId,
      },
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    Object.entries(FONTS).forEach(([k, f]) => doc.registerFont(k, f));

    const W = doc.page.width; // 841.89
    const H = doc.page.height; // 595.28
    const cx = W / 2;

    // Background and gradient frame
    doc.rect(0, 0, W, H).fill(COLORS.paper);
    const frame = doc.linearGradient(0, 0, W, H);
    frame.stop(0, COLORS.blue).stop(1, COLORS.violet);
    doc.rect(18, 18, W - 36, H - 36).lineWidth(7).stroke(frame);
    doc.rect(32, 32, W - 64, H - 64).lineWidth(1).stroke(COLORS.orange);

    // Corner accents
    doc.save().fillColor(COLORS.orange);
    [[32, 32, 1, 1], [W - 32, 32, -1, 1], [32, H - 32, 1, -1], [W - 32, H - 32, -1, -1]].forEach(([x, y, dx, dy]) => {
      doc.moveTo(x, y).lineTo(x + 34 * dx, y).lineTo(x, y + 34 * dy).closePath().fill();
    });
    doc.restore();

    // Logos: Mind Merge badge (top left); optional college logos (top right)
    const mmLogo = maybe('logo-badge.png');
    const necLogo = maybe('nec-logo.png');
    const nbsLogo = maybe('nbs-logo.png');
    if (mmLogo) doc.image(mmLogo, 60, 46, { fit: [92, 92] });
    if (necLogo) doc.image(necLogo, W - 168, 54, { fit: [108, 76], align: 'center', valign: 'center' });
    if (nbsLogo) doc.image(nbsLogo, W - 248, 54, { fit: [70, 56] });

    // Institution
    doc.font('semibold').fontSize(15).fillColor(COLORS.blue).text(S.college.name.toUpperCase(), 0, 54, { width: W, align: 'center', characterSpacing: 1.2 });
    doc.font('regular').fontSize(10).fillColor(COLORS.muted).text(`${S.department.name}  |  ${S.college.place}`, 0, 74, { width: W, align: 'center' });

    // Brand
    doc.font('bold').fontSize(40).fillColor(COLORS.ink);
    const mind = 'Mind ';
    const merge = 'Merge';
    const tail = ' 2K27';
    const wMind = doc.widthOfString(mind);
    const wMerge = doc.widthOfString(merge);
    const wTail = doc.widthOfString(tail);
    const startX = cx - (wMind + wMerge + wTail) / 2;
    doc.fillColor(COLORS.ink).text(mind, startX, 98, { lineBreak: false });
    doc.fillColor(COLORS.orange).text(merge, startX + wMind, 98, { lineBreak: false });
    doc.fillColor(COLORS.ink).text(tail, startX + wMind + wMerge, 98, { lineBreak: false });
    doc.font('regular').fontSize(11).fillColor(COLORS.violet).text(`${S.subtitle}  ·  ${S.tagline}`, 0, 146, { width: W, align: 'center' });

    // Title
    doc.font('semibold').fontSize(22).fillColor(COLORS.blue).text('Certificate of Participation', 0, 178, { width: W, align: 'center', characterSpacing: 2 });
    doc.moveTo(cx - 70, 208).lineTo(cx + 70, 208).lineWidth(2).stroke(COLORS.orange);

    doc.font('regular').fontSize(13).fillColor(COLORS.muted).text('This is to certify that', 0, 222, { width: W, align: 'center' });

    // Student name: shrink to fit long names
    let size = 46;
    doc.font('script');
    while (size > 22 && doc.fontSize(size).widthOfString(data.studentName) > W - 200) size -= 2;
    doc.font('script').fontSize(size).fillColor(COLORS.ink).text(data.studentName, 0, 244, { width: W, align: 'center', lineBreak: false });
    doc.moveTo(cx - 230, 306).lineTo(cx + 230, 306).lineWidth(0.8).stroke('#c9cce6');

    doc.font('regular').fontSize(13).fillColor(COLORS.muted).text('from', 0, 314, { width: W, align: 'center' });
    doc.font('semibold').fontSize(16).fillColor(COLORS.ink).text(data.college, 100, 332, { width: W - 200, align: 'center', height: 24, ellipsis: true });

    doc.font('regular').fontSize(13).fillColor(COLORS.muted).text('has participated in the event', 0, 362, { width: W, align: 'center' });
    doc.font('bold').fontSize(22).fillColor(COLORS.violet).text(data.eventName, 100, 382, { width: W - 200, align: 'center', height: 30, ellipsis: true });
    doc.font('regular').fontSize(12.5).fillColor(COLORS.muted).text(
      `conducted as part of ${S.name}, ${S.subtitle}, held on ${data.symposiumDate} at ${S.venue}, ${S.college.name}, ${S.college.place}.`,
      120, 418, { width: W - 240, align: 'center', lineGap: 2 }
    );

    // Signatures (three columns). Optional PNGs: signature-convenor.png, signature-head.png, signature-principal.png
    const sigY = 490;
    const cols = [
      { x: 150, img: maybe('signature-convenor.png'), lines: [S.contacts.convenors.map((c) => c.name).join(' & '), 'Convenors, Nandha Business School'] },
      { x: cx, img: maybe('signature-head.png'), lines: [S.contacts.head.name, 'Head, Nandha Business School'] },
      { x: W - 150, img: maybe('signature-principal.png'), lines: [S.contacts.principal.name, 'Principal'] },
    ];
    cols.forEach((c) => {
      if (c.img) doc.image(c.img, c.x - 50, sigY - 38, { fit: [100, 36] });
      doc.moveTo(c.x - 100, sigY).lineTo(c.x + 100, sigY).lineWidth(0.8).stroke(COLORS.muted);
      doc.font('semibold').fontSize(9.5).fillColor(COLORS.ink).text(c.lines[0], c.x - 110, sigY + 5, { width: 220, align: 'center' });
      doc.font('regular').fontSize(8.5).fillColor(COLORS.muted).text(c.lines[1], c.x - 110, sigY + 18, { width: 220, align: 'center' });
    });

    // Footer: certificate ID
    doc.font('regular').fontSize(8.5).fillColor(COLORS.muted).text(`Certificate ID: ${data.certificateId}`, 50, H - 50, { width: W - 100, align: 'center' });

    doc.end();
  });
}

module.exports = { renderCertificate };
```

### `server/src/services/certificateService.js`

```js
const S = require('../config/symposium');
const { Certificate, Registration, ParticipationStatus, Student, Event } = require('../models');
const { AppError, isDuplicateKey } = require('../utils/helpers');
const { newCertificateId } = require('../utils/ids');
const { renderCertificate } = require('./certificatePdf');
const { sendMail } = require('./mailer');
const { certificateEmail } = require('./emailTemplates');

const LOCK_MS = 5 * 60 * 1000;

async function loadCompletedRegistration(registrationId) {
  const reg = await Registration.findById(registrationId).populate('student').populate('event');
  if (!reg) throw new AppError(404, 'Registration not found.');
  const p = await ParticipationStatus.findOne({ registration: reg._id });
  // Certificates exist only for participation an admin has confirmed as completed.
  if (!p || p.status !== 'completed') {
    throw new AppError(409, 'A certificate can only be issued after the participation is marked Completed.');
  }
  return reg;
}

/** Creates the certificate record once. Calling again returns the existing one (no duplicates). */
async function ensureCertificate(registrationId, adminId) {
  const reg = await loadCompletedRegistration(registrationId);
  const found = await Certificate.findOne({ registration: reg._id });
  if (found) return { certificate: found, created: false };

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const cert = await Certificate.create({
        registration: reg._id,
        student: reg.student._id,
        event: reg.event._id,
        certificateId: newCertificateId(),
        snapshot: {
          studentName: reg.student.name,
          college: reg.student.college,
          eventName: reg.event.name,
          symposiumDate: S.dateLong,
        },
        generatedBy: adminId,
        email: { status: 'pending', to: reg.student.email },
      });
      return { certificate: cert, created: true };
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
      const again = await Certificate.findOne({ registration: reg._id });
      if (again) return { certificate: again, created: false }; // another request won the race
      // otherwise the certificateId collided: loop and pick a new one
    }
  }
  throw new AppError(500, 'Could not create the certificate. Please try again.');
}

function pdfFor(cert) {
  return renderCertificate({ certificateId: cert.certificateId, ...cert.snapshot });
}

/**
 * Emails the certificate. Atomically "claims" the send so two clicks / two servers cannot email twice.
 * force=true is used only by the explicit Resend action.
 */
async function sendCertificate(certId, { force = false } = {}) {
  const now = new Date();
  const staleLock = new Date(now.getTime() - LOCK_MS);
  const claimable = force
    ? { $or: [{ 'email.status': { $ne: 'sending' } }, { 'email.lockedAt': { $lt: staleLock } }] }
    : { $or: [{ 'email.status': { $in: ['pending', 'failed'] } }, { 'email.status': 'sending', 'email.lockedAt': { $lt: staleLock } }] };

  const wasSent = force ? await Certificate.findById(certId).select('email.status') : null;
  const update = { $set: { 'email.status': 'sending', 'email.lockedAt': now }, $inc: { 'email.attempts': 1 } };
  if (force && wasSent && wasSent.email.status === 'sent') update.$inc['email.resendCount'] = 1;

  const cert = await Certificate.findOneAndUpdate({ _id: certId, ...claimable }, update, { new: true });
  if (!cert) {
    const current = await Certificate.findById(certId);
    if (!current) throw new AppError(404, 'Certificate not found.');
    return { certificate: current, sent: false, skipped: true };
  }

  try {
    const student = await Student.findById(cert.student);
    const to = student ? student.email : cert.email.to;
    const pdf = await pdfFor(cert);
    const mail = certificateEmail({ studentName: cert.snapshot.studentName, eventName: cert.snapshot.eventName, certificateId: cert.certificateId });
    await sendMail({
      to,
      ...mail,
      attachments: [{ filename: `MindMerge2K27-Certificate-${cert.certificateId}.pdf`, content: pdf, contentType: 'application/pdf' }],
    });
    const done = await Certificate.findByIdAndUpdate(
      cert._id,
      { $set: { 'email.status': 'sent', 'email.sentAt': new Date(), 'email.to': to, 'email.lastError': null }, $unset: { 'email.lockedAt': '' } },
      { new: true }
    );
    return { certificate: done, sent: true };
  } catch (err) {
    console.error('[email] certificate failed:', err.message);
    const failed = await Certificate.findByIdAndUpdate(
      cert._id,
      { $set: { 'email.status': 'failed', 'email.lastError': String(err.message).slice(0, 300) }, $unset: { 'email.lockedAt': '' } },
      { new: true }
    );
    return { certificate: failed, sent: false, error: err.message };
  }
}

/** Generate (if needed) and email (if not already emailed). Safe to call repeatedly. */
async function issueAndSend(registrationId, adminId) {
  const { certificate, created } = await ensureCertificate(registrationId, adminId);
  if (certificate.email.status === 'sent') return { certificate, created, sent: false, skipped: true };
  const result = await sendCertificate(certificate._id);
  return { ...result, created };
}

async function resend(certId) {
  const cert = await Certificate.findById(certId);
  if (!cert) throw new AppError(404, 'Certificate not found.');
  await loadCompletedRegistration(cert.registration); // still must be Completed
  return sendCertificate(certId, { force: true });
}

async function getPdf(certId) {
  const cert = await Certificate.findById(certId);
  if (!cert) throw new AppError(404, 'Certificate not found.');
  await loadCompletedRegistration(cert.registration);
  return { cert, pdf: await pdfFor(cert) };
}

module.exports = { ensureCertificate, sendCertificate, issueAndSend, resend, getPdf };
```

### `server/src/services/emailTemplates.js`

```js
const S = require('../config/symposium');
const { escapeHtml: h } = require('../utils/helpers');

const C = { blue: '#1b3fa6', violet: '#5a2d9c', orange: '#f7931e', ink: '#171a3d', soft: '#f3f4fb', line: '#e3e5f2' };

function layout({ preheader, title, bodyHtml }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title)}</title></head>
<body style="margin:0;padding:0;background:${C.soft};font-family:Segoe UI,Helvetica,Arial,sans-serif;color:${C.ink};">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${h(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.soft};padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid ${C.line};">
  <tr><td style="background:${C.blue};background-image:linear-gradient(120deg,${C.blue},${C.violet});padding:22px 32px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td width="132" valign="middle"><img src="cid:mm-logo" width="120" alt="Mind Merge 2K27" style="display:block;border:0;width:120px;height:auto;"></td>
      <td valign="middle" style="padding-left:14px;">
        <div style="font-size:12px;letter-spacing:.14em;color:#cfd6ff;">${h(S.subtitle)}</div>
        <div style="font-size:15px;color:#ffffff;line-height:1.4;margin-top:6px;font-weight:600;">${h(S.college.name)}</div>
        <div style="font-size:13px;color:#dfe3ff;margin-top:4px;">${h(S.tagline)}</div>
      </td>
    </tr></table>
  </td></tr>
  <tr><td style="height:4px;background:${C.orange};font-size:0;line-height:0;">&nbsp;</td></tr>
  <tr><td style="padding:30px 32px 8px 32px;font-size:15px;line-height:1.6;">${bodyHtml}</td></tr>
  <tr><td style="padding:18px 32px 28px 32px;font-size:12px;line-height:1.6;color:#5b6088;border-top:1px solid ${C.line};">
    ${h(S.department.name)}, ${h(S.college.name)}, ${h(S.college.place)}<br>
    Questions? Call ${h(S.contacts.convenors[0].name)} (${h(S.contacts.convenors[0].phone)}) or
    ${h(S.contacts.studentCoordinators[0].name)} (${h(S.contacts.studentCoordinators[0].phone)}).<br>
    <a href="${h(S.college.website)}" style="color:${C.blue};">${h(S.college.websiteLabel)}</a>
  </td></tr>
</table>
</td></tr></table></body></html>`;
}

const detailsTable = () => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.soft};border-radius:10px;margin:18px 0;">
  <tr><td style="padding:14px 18px;font-size:14px;line-height:1.7;">
    <strong>Date:</strong> ${h(S.dateLabel)}<br>
    <strong>Venue:</strong> ${h(S.venue)}, ${h(S.college.name)}, ${h(S.college.place)}<br>
    <strong>Registration desk opens:</strong> ${h(S.registrationTime)}<br>
    <strong>Included:</strong> ${S.perks.map(h).join(', ')}
  </td></tr>
</table>`;

function registrationConfirmation({ student, registrations, payment, paymentEnabled }) {
  const rows = registrations
    .map(
      (r) => `<tr>
        <td style="padding:10px 12px;border-bottom:1px solid ${C.line};font-size:14px;">${h(r.eventName)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid ${C.line};font-size:14px;font-family:Consolas,Menlo,monospace;white-space:nowrap;">${h(r.registrationId)}</td>
      </tr>`
    )
    .join('');
  const pay = payment || student.payment;
  const paymentLine = paymentEnabled
    ? `<p style="margin:0 0 12px 0;"><strong>Payment acknowledgement:</strong> Registration fee <strong>₹${pay.amount}</strong>${pay.paymentId ? ` (Payment ID: <code>${h(pay.paymentId)}</code>)` : ''}${pay.transactionId || pay.transactionRef ? ` · UTR/Ref: <code>${h(pay.transactionId || pay.transactionRef)}</code>` : ''}. Your payment is currently <strong>awaiting admin verification</strong>.</p>`
    : `<p style="margin:0 0 12px 0;">Registration fee: <strong>₹${pay.amount}</strong>. The organizing team will share payment details with you.</p>`;

  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:18px;"><strong>Welcome, ${h(student.name)}!</strong></p>
    <p style="margin:0 0 12px 0;">Your registration for Mind Merge 2K27 has been received. Keep this email: your registration ID is what the desk team will ask for at check-in.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${C.line};border-radius:10px;border-collapse:separate;margin:16px 0;">
      <tr style="background:${C.soft};"><th align="left" style="padding:10px 12px;font-size:12px;color:#5b6088;">Event</th><th align="left" style="padding:10px 12px;font-size:12px;color:#5b6088;">Registration ID</th></tr>
      ${rows}
    </table>
    <p style="margin:0 0 4px 0;font-size:14px;">${h(student.name)} (${h(student.level)}) · Roll no. ${h(student.rollNumber)} · ${h(student.department || '')}${student.yearOfStudy ? ` · ${h(student.yearOfStudy)}` : ''} · ${h(student.college)}</p>
    ${detailsTable()}
    ${paymentLine}
    <p style="margin:0 0 12px 0;">You can check your payment verification status anytime on the website using your Registration ID and email address.</p>
    <p style="margin:0 0 12px 0;">See you on stage,<br><strong>Team Mind Merge</strong></p>`;
  return {
    subject: `You're registered for Mind Merge 2K27 – ${registrations.map((r) => r.registrationId).join(', ')}`,
    html: layout({ preheader: 'Your registration and payment submission have been received.', title: 'Registration & Payment Received', bodyHtml }),
    text: [
      `Welcome, ${student.name}!`,
      'Your registration for Mind Merge 2K27 has been received.',
      ...registrations.map((r) => `- ${r.eventName}: ${r.registrationId}`),
      `Payment amount: INR ${pay.amount} (Status: Awaiting admin verification)`,
      `Date: ${S.dateLabel}`,
      `Venue: ${S.venue}, ${S.college.name}, ${S.college.place}`,
      `Registration desk opens: ${S.registrationTime}`,
    ].join('\n'),
  };
}

function paymentApprovedEmail({ student, payment, registrations }) {
  const regList = registrations.map((r) => `${r.eventName} (${r.registrationId})`).join(', ');
  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:18px;color:#047857;"><strong>Payment Verified &amp; Registration Confirmed!</strong></p>
    <p style="margin:0 0 12px 0;">Dear ${h(student.name)}, your payment for Mind Merge 2K27 has been verified successfully by the admin. Your registration is now confirmed.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.soft};border-radius:10px;margin:16px 0;">
      <tr><td style="padding:14px 18px;font-size:14px;line-height:1.7;">
        <strong>Payment ID:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(payment.paymentId)}</span><br>
        <strong>Amount:</strong> ₹${h(String(payment.amount))} (${h(payment.category)})<br>
        <strong>Transaction ID / UTR:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(payment.transactionId || '')}</span><br>
        <strong>Events:</strong> ${h(regList)}
      </td></tr>
    </table>
    ${detailsTable()}
    <p style="margin:0 0 12px 0;">Bring your college ID card to the ${h(S.venue)} by ${h(S.registrationTime)} on ${h(S.dateLabel)}.</p>
    <p style="margin:0 0 12px 0;">Best wishes,<br><strong>Team Mind Merge 2K27</strong></p>`;
  return {
    subject: `Payment Verified – Mind Merge 2K27 (${payment.paymentId})`,
    html: layout({ preheader: 'Your Mind Merge 2K27 payment has been approved.', title: 'Payment Verified', bodyHtml }),
    text: `Dear ${student.name},\n\nYour payment (${payment.paymentId}, INR ${payment.amount}, UTR ${payment.transactionId || ''}) has been verified successfully. Your Mind Merge 2K27 registration is confirmed.\nEvents: ${regList}\n\nTeam Mind Merge 2K27`,
  };
}

function paymentRejectedEmail({ student, payment, registrations, reason }) {
  const regList = registrations.map((r) => `${r.eventName} (${r.registrationId})`).join(', ');
  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:18px;color:#b91c1c;"><strong>Payment Verification Rejected</strong></p>
    <p style="margin:0 0 12px 0;">Dear ${h(student.name)}, unfortunately your payment submission for Mind Merge 2K27 could not be verified.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;margin:16px 0;">
      <tr><td style="padding:14px 18px;font-size:14px;line-height:1.7;color:#7f1d1d;">
        <strong>Payment ID:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(payment.paymentId)}</span><br>
        <strong>UTR / Transaction ID:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(payment.transactionId || '')}</span><br>
        <strong>Reason:</strong> ${h(reason)}<br>
        <strong>Events:</strong> ${h(regList)}
      </td></tr>
    </table>
    <p style="margin:0 0 12px 0;">Please contact the student coordinators (${h(S.contacts.studentCoordinators[0].name)}: ${h(S.contacts.studentCoordinators[0].phone)}) with your payment receipt and Registration ID for assistance.</p>
    <p style="margin:0 0 12px 0;">Regards,<br><strong>Team Mind Merge 2K27</strong></p>`;
  return {
    subject: `Action Required: Payment Verification Rejected – Mind Merge 2K27 (${payment.paymentId})`,
    html: layout({ preheader: 'Your payment verification was rejected. View details.', title: 'Payment Rejected', bodyHtml }),
    text: `Dear ${student.name},\n\nYour payment verification (${payment.paymentId}, UTR ${payment.transactionId || ''}) was rejected.\nReason: ${reason}\nEvents: ${regList}\nPlease contact our coordinators for help.\n\nTeam Mind Merge 2K27`,
  };
}

function certificateEmail({ studentName, eventName, certificateId }) {
  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:18px;"><strong>Congratulations, ${h(studentName)}!</strong></p>
    <p style="margin:0 0 12px 0;">Thank you for taking part in <strong>${h(eventName)}</strong> at Mind Merge 2K27. Your participation certificate is attached to this email as a PDF.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.soft};border-radius:10px;margin:16px 0;">
      <tr><td style="padding:14px 18px;font-size:14px;line-height:1.7;">
        <strong>Event:</strong> ${h(eventName)}<br>
        <strong>Held on:</strong> ${h(S.dateLong)}<br>
        <strong>Certificate ID:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(certificateId)}</span>
      </td></tr>
    </table>
    <p style="margin:0 0 12px 0;">We hope to see you again at the next edition.</p>
    <p style="margin:0 0 12px 0;">Warm regards,<br><strong>Team Mind Merge 2K27</strong></p>`;
  return {
    subject: `Your Mind Merge 2K27 certificate – ${eventName}`,
    html: layout({ preheader: `Your certificate for ${eventName} is attached.`, title: 'Your certificate', bodyHtml }),
    text: `Congratulations, ${studentName}!\n\nYour participation certificate for ${eventName} at Mind Merge 2K27 is attached as a PDF.\nCertificate ID: ${certificateId}\n\nTeam Mind Merge 2K27`,
  };
}

module.exports = { registrationConfirmation, paymentApprovedEmail, paymentRejectedEmail, certificateEmail };
```

### `server/src/services/exportService.js`

```js
const ExcelJS = require('exceljs');
const { listRegistrations } = require('./adminQueries');
const { Event } = require('../models');

const COLUMNS = [
  { header: 'Registration ID', key: 'registrationId', width: 18 },
  { header: 'Student name', key: 'name', width: 26 },
  { header: 'Roll number', key: 'rollNumber', width: 16 },
  { header: 'Mobile number', key: 'mobileNumber', width: 16 },
  { header: 'College', key: 'college', width: 34 },
  { header: 'Department', key: 'department', width: 22 },
  { header: 'Year of study', key: 'yearOfStudy', width: 14 },
  { header: 'Level', key: 'level', width: 8 },
  { header: 'Email', key: 'email', width: 30 },
  { header: 'Event', key: 'event', width: 30 },
  { header: 'Participation', key: 'participation', width: 16 },
  { header: 'Payment ID', key: 'paymentId', width: 16 },
  { header: 'Fee (INR)', key: 'amount', width: 10 },
  { header: 'Payment status', key: 'paymentStatus', width: 15 },
  { header: 'Transaction ref', key: 'transactionRef', width: 18 },
  { header: 'Rejection reason', key: 'rejectionReason', width: 26 },
  { header: 'Registered on', key: 'registeredAt', width: 20 },
  { header: 'Certificate ID', key: 'certificateId', width: 22 },
  { header: 'Certificate email', key: 'certificateEmail', width: 16 },
];

const label = (s) => (s || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '');

function toRow(r) {
  return {
    registrationId: r.registrationId,
    name: r.student?.name,
    rollNumber: r.student?.rollNumber,
    mobileNumber: r.student?.mobileNumber || '',
    college: r.student?.college,
    department: r.student?.department || '',
    yearOfStudy: r.student?.yearOfStudy || '',
    level: r.student?.level,
    email: r.student?.email,
    event: r.event?.name,
    participation: label(r.participation),
    paymentId: r.paymentRecord?.paymentId || r.student?.payment?.paymentId || '',
    amount: r.student?.payment?.amount,
    paymentStatus: r.paymentRecord?.status || label(r.student?.payment?.status),
    transactionRef: r.paymentRecord?.transactionId || r.student?.payment?.transactionRef || '',
    rejectionReason: r.paymentRecord?.rejectionReason || r.student?.payment?.rejectionReason || '',
    registeredAt: fmt(r.registeredAt),
    certificateId: r.certificate?.certificateId || '',
    certificateEmail: r.certificate ? label(r.certificate.emailStatus) : 'Not generated',
  };
}

// Stops spreadsheet apps from running a cell that starts with = + - @ as a formula.
const safe = (v) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

function addSheet(wb, name, rows) {
  const ws = wb.addWorksheet(name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet');
  ws.columns = COLUMNS;
  rows.forEach((r) => {
    const row = toRow(r);
    Object.keys(row).forEach((k) => (row[k] = safe(row[k])));
    ws.addRow(row);
  });
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B3FA6' } };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = { from: 'A1', to: { row: 1, column: COLUMNS.length } };
  return ws;
}

const all = (q) => listRegistrations({ ...q, page: 1, limit: 100000 }, { paginate: false });

/** Returns { filename, contentType, buffer } for the requested export. */
async function buildExport({ format, query, layout }) {
  const stamp = new Date().toISOString().slice(0, 10);
  const { items } = await all(query);

  if (format === 'csv') {
    const esc = (v) => {
      const s = String(safe(v ?? ''));
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [COLUMNS.map((c) => esc(c.header)).join(',')];
    items.forEach((r) => {
      const row = toRow(r);
      lines.push(COLUMNS.map((c) => esc(row[c.key])).join(','));
    });
    // BOM so Excel opens UTF-8 names correctly
    return { filename: `mind-merge-2k27-registrations-${stamp}.csv`, contentType: 'text/csv; charset=utf-8', buffer: Buffer.from('\ufeff' + lines.join('\r\n'), 'utf8') };
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Mind Merge 2K27';
  wb.created = new Date();
  if (layout === 'by-event') {
    const events = await Event.find().sort({ order: 1 });
    addSheet(wb, 'All registrations', items);
    events.forEach((ev) => addSheet(wb, ev.name, items.filter((r) => String(r.event?.id) === String(ev._id))));
  } else {
    addSheet(wb, 'Registrations', items);
  }
  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  return {
    filename: `mind-merge-2k27-${layout === 'by-event' ? 'event-wise-lists' : 'registrations'}-${stamp}.xlsx`,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer,
  };
}

module.exports = { buildExport };
```

### `server/src/services/mailer.js`

```js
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
```

### `server/src/services/paymentService.js`

```js
const { Student, Payment, Registration } = require('../models');
const { AppError, escapeRegex } = require('../utils/helpers');
const { newPaymentId } = require('../utils/ids');
const { logAdminAction } = require('./auditService');
const { sendMail } = require('./mailer');
const templates = require('./emailTemplates');

const STATUS_MESSAGES = {
  PENDING: 'Your payment is awaiting verification by the admin.',
  APPROVED: 'Your payment has been verified successfully. Your registration is confirmed.',
  REJECTED: 'Your payment verification was rejected.',
};

const toCanonicalPaymentStatus = (legacyStatus) => {
  if (legacyStatus === 'verified') return 'APPROVED';
  if (legacyStatus === 'rejected') return 'REJECTED';
  return 'PENDING';
};

const toLegacyPaymentStatus = (canonicalStatus) => {
  if (canonicalStatus === 'APPROVED') return 'verified';
  if (canonicalStatus === 'REJECTED') return 'rejected';
  return 'pending';
};

function serializePayment(p) {
  return {
    id: p._id,
    paymentId: p.paymentId,
    category: p.category,
    amount: p.amount,
    transactionId: p.transactionId || '',
    status: p.status,
    submittedAt: p.submittedAt || p.createdAt,
    verifiedAt: p.verifiedAt || null,
    rejectionReason: p.rejectionReason || '',
    hasScreenshot: Boolean(p.screenshot && p.screenshot.relativePath),
    screenshotMeta: p.screenshot?.relativePath
      ? { originalName: p.screenshot.originalName, mimeType: p.screenshot.mimeType, size: p.screenshot.size }
      : null,
    registrationIds: p.registrationIds || [],
    verificationHistory: (p.verificationHistory || []).map((h) => ({
      action: h.action,
      byName: h.byName || '',
      byEmail: h.byEmail || '',
      at: h.at,
      reason: h.reason || '',
    })),
    emailNotification: p.emailNotification || null,
    student: p.student && p.student._id
      ? {
          id: p.student._id,
          name: p.student.name,
          rollNumber: p.student.rollNumber,
          mobileNumber: p.student.mobileNumber || '',
          college: p.student.college,
          department: p.student.department || '',
          yearOfStudy: p.student.yearOfStudy || '',
          email: p.student.email,
          level: p.student.level,
        }
      : undefined,
    verifiedBy: p.verifiedBy && p.verifiedBy._id
      ? { id: p.verifiedBy._id, adminId: p.verifiedBy.adminId, name: p.verifiedBy.name, email: p.verifiedBy.email }
      : null,
  };
}

/** Ensures a Payment document exists even for legacy Student documents created prior to the Payment model. */
async function ensurePaymentForStudent(student) {
  if (student.payment?.paymentRef) {
    const existing = await Payment.findById(student.payment.paymentRef);
    if (existing) return existing;
  }
  const existingByStudent = await Payment.findOne({ student: student._id }).sort({ createdAt: -1 });
  if (existingByStudent) return existingByStudent;

  const regs = await Registration.find({ student: student._id });
  const payment = await Payment.create({
    paymentId: student.payment?.paymentId || newPaymentId(),
    student: student._id,
    registrations: regs.map((r) => r._id),
    registrationIds: regs.map((r) => r.registrationId),
    category: student.level,
    amount: student.payment?.amount || 0,
    transactionId: student.payment?.transactionRef || undefined,
    screenshot: student.payment?.screenshotPath ? { relativePath: student.payment.screenshotPath, storage: 'local' } : undefined,
    submittedAt: student.payment?.submittedAt || student.createdAt,
    status: toCanonicalPaymentStatus(student.payment?.status),
    verifiedAt: student.payment?.verifiedAt,
    verifiedBy: student.payment?.verifiedBy,
    rejectionReason: student.payment?.rejectionReason || student.payment?.note,
    verificationHistory: [{ action: 'SUBMITTED', at: student.payment?.submittedAt || student.createdAt }],
  });
  student.payment.paymentRef = payment._id;
  student.payment.paymentId = payment.paymentId;
  await student.save();
  return payment;
}

async function listPayments(q) {
  const filter = {};
  if (q.category) filter.category = q.category;
  if (q.status) filter.status = q.status;

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    const studentIds = await Student.find({
      $or: [{ name: rx }, { email: rx }, { rollNumber: rx }, { college: rx }, { mobileNumber: rx }],
    }).distinct('_id');
    filter.$or = [{ paymentId: rx }, { transactionId: rx }, { registrationIds: rx }, { student: { $in: studentIds } }];
  }

  const total = await Payment.countDocuments(filter);
  const rows = await Payment.find(filter)
    .sort({ submittedAt: -1, createdAt: -1 })
    .skip((q.page - 1) * q.limit)
    .limit(q.limit)
    .populate('student')
    .populate('verifiedBy', 'adminId name email');

  return { total, items: rows.map(serializePayment) };
}

async function sendPaymentDecisionEmail(payment, student, type, reason) {
  try {
    const regs = await Registration.find({ student: student._id }).populate('event');
    const items = regs.map((r) => ({ registrationId: r.registrationId, eventName: r.event?.name || 'Event' }));
    const mail =
      type === 'APPROVED'
        ? templates.paymentApprovedEmail({ student, payment, registrations: items })
        : templates.paymentRejectedEmail({ student, payment, registrations: items, reason });
    await sendMail({ to: student.email, ...mail });
    await Payment.updateOne(
      { _id: payment._id },
      { 'emailNotification.status': 'sent', 'emailNotification.lastType': type, 'emailNotification.sentAt': new Date(), 'emailNotification.error': null }
    );
    return { sent: true, error: null };
  } catch (err) {
    const msg = String(err.message).slice(0, 300);
    console.error(`[email] payment ${type} notification failed:`, msg);
    await Payment.updateOne(
      { _id: payment._id },
      { 'emailNotification.status': 'failed', 'emailNotification.lastType': type, 'emailNotification.error': msg }
    ).catch(() => {});
    return { sent: false, error: msg };
  }
}

async function approvePayment(id, admin, req) {
  const existing = await Payment.findById(id);
  if (!existing) throw new AppError(404, 'Payment record not found.');

  const now = new Date();
  const updated = await Payment.findOneAndUpdate(
    { _id: existing._id, status: 'PENDING' },
    {
      $set: {
        status: 'APPROVED',
        verifiedBy: admin._id,
        verifiedAt: now,
        rejectionReason: undefined,
      },
      $push: {
        verificationHistory: {
          action: 'APPROVED',
          by: admin._id,
          byName: admin.name,
          byEmail: admin.email,
          at: now,
        },
      },
    },
    { new: true }
  )
    .populate('student')
    .populate('verifiedBy', 'adminId name email');

  if (!updated) {
    if (existing.status === 'APPROVED') {
      throw new AppError(409, 'This payment has already been approved.');
    }
    throw new AppError(409, 'This payment was already rejected and cannot be approved.');
  }

  const student = await Student.findById(updated.student._id || updated.student);
  if (student) {
    student.payment.status = 'verified';
    student.payment.verifiedAt = now;
    student.payment.verifiedBy = admin._id;
    student.payment.rejectionReason = undefined;
    student.payment.note = undefined;
    await student.save();
  }

  await logAdminAction({
    admin,
    action: 'PAYMENT_APPROVED',
    targetType: 'Payment',
    targetId: updated.paymentId,
    details: { studentId: String(updated.student._id), amount: updated.amount, transactionId: updated.transactionId },
    req,
  });

  const emailResult = student ? await sendPaymentDecisionEmail(updated, student, 'APPROVED') : { sent: false, error: null };
  const refreshed = await Payment.findById(updated._id).populate('student').populate('verifiedBy', 'adminId name email');
  return { payment: serializePayment(refreshed), email: emailResult };
}

async function rejectPayment(id, reason, admin, req) {
  const existing = await Payment.findById(id);
  if (!existing) throw new AppError(404, 'Payment record not found.');

  const now = new Date();
  const updated = await Payment.findOneAndUpdate(
    { _id: existing._id, status: 'PENDING' },
    {
      $set: {
        status: 'REJECTED',
        verifiedBy: admin._id,
        verifiedAt: now,
        rejectionReason: reason,
      },
      $push: {
        verificationHistory: {
          action: 'REJECTED',
          by: admin._id,
          byName: admin.name,
          byEmail: admin.email,
          at: now,
          reason,
        },
      },
    },
    { new: true }
  )
    .populate('student')
    .populate('verifiedBy', 'adminId name email');

  if (!updated) {
    if (existing.status === 'REJECTED') {
      throw new AppError(409, 'This payment has already been rejected.');
    }
    throw new AppError(409, 'This payment has already been approved and cannot be rejected.');
  }

  const student = await Student.findById(updated.student._id || updated.student);
  if (student) {
    student.payment.status = 'rejected';
    student.payment.rejectedAt = now;
    student.payment.rejectedBy = admin._id;
    student.payment.rejectionReason = reason;
    student.payment.note = reason;
    student.payment.verifiedAt = undefined;
    student.payment.verifiedBy = undefined;
    await student.save();
  }

  await logAdminAction({
    admin,
    action: 'PAYMENT_REJECTED',
    targetType: 'Payment',
    targetId: updated.paymentId,
    details: { studentId: String(updated.student._id), reason, transactionId: updated.transactionId },
    req,
  });

  const emailResult = student ? await sendPaymentDecisionEmail(updated, student, 'REJECTED', reason) : { sent: false, error: null };
  const refreshed = await Payment.findById(updated._id).populate('student').populate('verifiedBy', 'adminId name email');
  return { payment: serializePayment(refreshed), email: emailResult };
}

async function lookupStudentPaymentStatus({ registrationId, email }) {
  const reg = await Registration.findOne({ registrationId: registrationId.toUpperCase() }).populate('student').populate('event');
  if (!reg || !reg.student || reg.student.email !== email.toLowerCase()) {
    throw new AppError(404, 'No registration found matching that Registration ID and email address.');
  }

  const student = reg.student;
  const [allRegs, payment] = await Promise.all([
    Registration.find({ student: student._id }).populate('event').sort({ createdAt: 1 }),
    Payment.findOne({ student: student._id }).sort({ createdAt: -1 }),
  ]);

  const status = payment ? payment.status : toCanonicalPaymentStatus(student.payment?.status);
  const rejectionReason = status === 'REJECTED' ? (payment?.rejectionReason || student.payment?.rejectionReason || student.payment?.note || '') : '';

  return {
    registrationId: reg.registrationId,
    student: {
      name: student.name,
      rollNumber: student.rollNumber,
      college: student.college,
      department: student.department || '',
      yearOfStudy: student.yearOfStudy || '',
      level: student.level,
      email: student.email,
    },
    registrations: allRegs.map((r) => ({
      registrationId: r.registrationId,
      eventName: r.event?.name || '',
      category: r.event?.category || '',
      registeredAt: r.createdAt,
    })),
    payment: {
      paymentId: payment?.paymentId || student.payment?.paymentId || null,
      category: payment?.category || student.level,
      amount: payment?.amount ?? student.payment?.amount ?? 0,
      transactionId: payment?.transactionId || student.payment?.transactionRef || '',
      status,
      statusMessage: STATUS_MESSAGES[status],
      rejectionReason,
      submittedAt: payment?.submittedAt || student.payment?.submittedAt || student.createdAt,
      verifiedAt: payment?.verifiedAt || student.payment?.verifiedAt || student.payment?.rejectedAt || null,
    },
  };
}

module.exports = {
  STATUS_MESSAGES,
  toCanonicalPaymentStatus,
  toLegacyPaymentStatus,
  serializePayment,
  ensurePaymentForStudent,
  listPayments,
  approvePayment,
  rejectPayment,
  lookupStudentPaymentStatus,
};
```

### `server/src/services/registrationService.js`

```js
const { env } = require('../config/env');
const { getFees } = require('../config/fees');
const { Student, Payment, Event, Registration, ParticipationStatus } = require('../models');
const { AppError, isDuplicateKey } = require('../utils/helpers');
const { newRegistrationId, newPaymentId } = require('../utils/ids');
const { saveScreenshotFile, removeScreenshotFile } = require('../middleware/upload');
const { sendMail } = require('./mailer');
const templates = require('./emailTemplates');

async function createRegistrationDoc(studentId, eventId) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await Registration.create({ registrationId: newRegistrationId(), student: studentId, event: eventId });
    } catch (err) {
      if (isDuplicateKey(err) && /registrationId/.test(err.message)) continue; // ID collision, try a new one
      throw err;
    }
  }
  throw new AppError(500, 'Could not generate a registration ID. Please try again.');
}

async function createPaymentDoc(payload) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await Payment.create({ ...payload, paymentId: newPaymentId() });
    } catch (err) {
      if (isDuplicateKey(err) && /paymentId/.test(err.message)) continue;
      throw err;
    }
  }
  throw new AppError(500, 'Could not generate a payment ID. Please try again.');
}

/**
 * Creates a student (or reuses the matching one), creates one registration per selected event,
 * validates and stores the payment screenshot + Payment record (PENDING verification).
 */
async function register(input, file = null) {
  const events = await Event.find({ slug: { $in: input.events }, isActive: true });
  if (events.length !== input.events.length) {
    throw new AppError(400, 'One or more selected events are not open for registration.', {
      errors: { events: 'Select events from the list.' },
    });
  }
  const ineligible = events.filter((e) => e.category !== 'Common' && e.category !== input.level);
  if (ineligible.length) {
    throw new AppError(400, `${ineligible.map((e) => e.name).join(', ')} ${ineligible.length > 1 ? 'are' : 'is'} not open to ${input.level} students.`, {
      errors: { events: `Not open to ${input.level} students: ${ineligible.map((e) => e.name).join(', ')}` },
    });
  }

  const collegeKey = Student.collegeKeyOf(input.college);
  const [byEmail, byRoll] = await Promise.all([
    Student.findOne({ email: input.email }),
    Student.findOne({ rollNumber: input.rollNumber, collegeKey }),
  ]);
  if (byEmail && byRoll && String(byEmail._id) !== String(byRoll._id)) {
    throw new AppError(409, 'This email and roll number belong to two different registrations. Check both and try again.');
  }
  const existing = byEmail || byRoll;
  if (existing) {
    if (existing.email !== input.email) {
      throw new AppError(409, 'This roll number is already registered with a different email address.', {
        errors: { rollNumber: 'Already registered with a different email.' },
      });
    }
    if (existing.rollNumber !== input.rollNumber || existing.collegeKey !== collegeKey) {
      throw new AppError(409, 'This email address is already registered with a different roll number or college.', {
        errors: { email: 'Already registered with different details.' },
      });
    }
    if (existing.level !== input.level) {
      throw new AppError(409, `This student is already registered as ${existing.level}.`, {
        errors: { level: `Registered earlier as ${existing.level}.` },
      });
    }
    const dup = await Registration.find({ student: existing._id, event: { $in: events.map((e) => e._id) } });
    if (dup.length) {
      const names = events.filter((e) => dup.some((d) => String(d.event) === String(e._id))).map((e) => e.name);
      throw new AppError(409, `You are already registered for ${names.join(', ')}.`, {
        errors: { events: `Already registered: ${names.join(', ')}` },
      });
    }
  }

  if (!existing && env.paymentEnabled) {
    if (!input.transactionRef) {
      throw new AppError(400, 'Enter the transaction ID / UTR number from your payment.', {
        errors: { transactionRef: 'Enter the transaction ID / UTR number from your payment.' },
      });
    }
    if (!file) {
      throw new AppError(400, 'Upload your payment screenshot (JPG, JPEG, or PNG).', {
        errors: { screenshot: 'Upload your payment screenshot.' },
      });
    }
  }

  if (!existing && input.transactionRef) {
    const refUpper = input.transactionRef.toUpperCase();
    const [usedStudent, usedPayment] = await Promise.all([
      Student.findOne({ 'payment.transactionRef': refUpper }),
      Payment.findOne({ transactionId: refUpper }),
    ]);
    if (usedStudent || usedPayment) {
      throw new AppError(409, 'This transaction ID / UTR has already been used.', {
        errors: { transactionRef: 'This reference was already used for another registration.' },
      });
    }
  }

  const fees = getFees();
  const feeAmount = fees.online[input.level];

  let savedScreenshot = null;
  if (!existing && file) {
    savedScreenshot = await saveScreenshotFile(file);
  }

  let student = existing;
  let createdStudent = false;
  let createdPayment = null;
  const createdRegs = [];
  const now = new Date();

  try {
    if (!student) {
      student = await Student.create({
        name: input.name,
        rollNumber: input.rollNumber,
        mobileNumber: input.mobileNumber,
        college: input.college,
        collegeKey,
        department: input.department,
        yearOfStudy: input.yearOfStudy,
        email: input.email,
        level: input.level,
        payment: {
          amount: feeAmount,
          status: 'pending',
          transactionRef: input.transactionRef,
          screenshotPath: savedScreenshot ? savedScreenshot.relativePath : undefined,
          submittedAt: now,
        },
      });
      createdStudent = true;
    }

    for (const ev of events) {
      const reg = await createRegistrationDoc(student._id, ev._id);
      createdRegs.push(reg);
      await ParticipationStatus.create({
        registration: reg._id,
        status: 'registered',
        history: [{ status: 'registered', at: now }],
      });
    }

    if (createdStudent && (input.transactionRef || savedScreenshot)) {
      createdPayment = await createPaymentDoc({
        student: student._id,
        registrations: createdRegs.map((r) => r._id),
        registrationIds: createdRegs.map((r) => r.registrationId),
        category: student.level,
        amount: feeAmount,
        transactionId: input.transactionRef,
        screenshot: savedScreenshot || undefined,
        submittedAt: now,
        status: 'PENDING',
        verificationHistory: [{ action: 'SUBMITTED', at: now }],
      });
      student.payment.paymentRef = createdPayment._id;
      student.payment.paymentId = createdPayment.paymentId;
      await student.save();
    } else if (!createdStudent && student.payment?.paymentRef) {
      await Payment.updateOne(
        { _id: student.payment.paymentRef },
        {
          $addToSet: {
            registrations: { $each: createdRegs.map((r) => r._id) },
            registrationIds: { $each: createdRegs.map((r) => r.registrationId) },
          },
        }
      );
      createdPayment = await Payment.findById(student.payment.paymentRef);
    }
  } catch (err) {
    // Roll back anything half-created and remove any orphaned screenshot file.
    await ParticipationStatus.deleteMany({ registration: { $in: createdRegs.map((r) => r._id) } }).catch(() => {});
    await Registration.deleteMany({ _id: { $in: createdRegs.map((r) => r._id) } }).catch(() => {});
    if (createdPayment) await Payment.deleteOne({ _id: createdPayment._id }).catch(() => {});
    if (createdStudent && student?._id) await Student.deleteOne({ _id: student._id }).catch(() => {});
    if (savedScreenshot) await removeScreenshotFile(savedScreenshot.relativePath);
    if (isDuplicateKey(err)) {
      throw new AppError(409, 'You are already registered or this transaction ID was already submitted.');
    }
    throw err;
  }

  const items = createdRegs.map((r) => {
    const ev = events.find((e) => String(e._id) === String(r.event));
    return {
      registrationId: r.registrationId,
      eventName: ev.name,
      eventSlug: ev.slug,
    };
  });

  const paymentSummary = {
    id: createdPayment?._id || student.payment?.paymentRef || null,
    paymentId: createdPayment?.paymentId || student.payment?.paymentId || null,
    amount: student.payment.amount,
    status: createdPayment?.status || (student.payment.status === 'verified' ? 'APPROVED' : student.payment.status === 'rejected' ? 'REJECTED' : 'PENDING'),
    transactionId: createdPayment?.transactionId || student.payment.transactionRef || null,
    submittedAt: createdPayment?.submittedAt || student.payment.submittedAt || now,
  };

  // Confirmation email runs asynchronously so an unconfigured/slow mail server never blocks registration.
  const emailDone = sendConfirmation(student, createdRegs, items, paymentSummary);

  return {
    message: env.paymentEnabled
      ? 'Your payment details have been submitted successfully. Your payment is currently awaiting admin verification.'
      : 'Registration successful.',
    student: {
      name: student.name,
      email: student.email,
      rollNumber: student.rollNumber,
      mobileNumber: student.mobileNumber,
      college: student.college,
      department: student.department,
      yearOfStudy: student.yearOfStudy,
      level: student.level,
    },
    payment: paymentSummary,
    registrations: items,
    emailDone,
  };
}

async function sendConfirmation(student, regs, items, payment) {
  const ids = regs.map((r) => r._id);
  try {
    const mail = templates.registrationConfirmation({
      student,
      registrations: items,
      payment,
      paymentEnabled: env.paymentEnabled,
    });
    await sendMail({ to: student.email, ...mail });
    await Registration.updateMany(
      { _id: { $in: ids } },
      { 'confirmationEmail.status': 'sent', 'confirmationEmail.sentAt': new Date() }
    );
  } catch (err) {
    console.error('[email] registration confirmation failed:', err.message);
    await Registration.updateMany(
      { _id: { $in: ids } },
      { 'confirmationEmail.status': 'failed', 'confirmationEmail.error': String(err.message).slice(0, 300) }
    ).catch(() => {});
  }
}

module.exports = { register };
```

### `server/src/utils/errors.js`

```js
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (m, d) => new HttpError(400, m, d);
export const unauthorized = (m = 'Authentication required') => new HttpError(401, m);
export const forbidden = (m = 'You do not have permission to do that') => new HttpError(403, m);
export const notFound = (m = 'Not found') => new HttpError(404, m);
export const conflict = (m, d) => new HttpError(409, m, d);

// Wrap async route handlers so rejected promises reach the error middleware.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
```

### `server/src/utils/helpers.js`

```js
class AppError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    Object.assign(this, extra);
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isDuplicateKey = (err) => err && (err.code === 11000 || /E11000/.test(err.message || ''));

module.exports = { AppError, asyncHandler, escapeHtml, escapeRegex, isDuplicateKey };
```

### `server/src/utils/ids.js`

```js
const crypto = require('crypto');

// No 0/O/1/I/L so IDs are easy to read out loud or copy from an email.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function randomCode(length = 8) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

const newRegistrationId = () => `MM27-${randomCode(8)}`;
const newCertificateId = () => `MM27-CERT-${randomCode(10)}`;
const newPaymentId = () => `PAY-${randomCode(8)}`;
const newAdminId = () => `ADM-${randomCode(6)}`;

module.exports = { randomCode, newRegistrationId, newCertificateId, newPaymentId, newAdminId };
```

### `server/src/utils/schemas.js`

```js
const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');

function normalizeEventsField(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return [];
      }
    }
    return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

const registerSchema = z.object({
  name: z
    .string({ required_error: 'Enter your full name.' })
    .trim()
    .min(2, 'Enter your full name.')
    .max(80, 'Name is too long.')
    .regex(/^[\p{L}][\p{L}\p{M}\s.'-]*$/u, 'Use letters, spaces, dots and hyphens only.'),
  rollNumber: z
    .string({ required_error: 'Enter your roll number.' })
    .trim()
    .min(3, 'Roll number looks too short.')
    .max(30, 'Roll number is too long.')
    .regex(/^[A-Za-z0-9][A-Za-z0-9\-/_.]*$/, 'Use letters, numbers and - / _ . only.')
    .transform((s) => s.toUpperCase()),
  mobileNumber: z
    .string({ required_error: 'Enter your mobile number.' })
    .trim()
    .transform((s) => s.replace(/[\s()-]/g, ''))
    .refine((s) => /^(?:\+91)?[6-9]\d{9}$|^\+?\d{10,15}$/.test(s), 'Enter a valid 10-digit mobile number.'),
  college: z
    .string({ required_error: 'Enter your college name.' })
    .trim()
    .min(3, 'Enter your college name.')
    .max(120, 'College name is too long.'),
  department: z
    .string({ required_error: 'Enter your department.' })
    .trim()
    .min(2, 'Enter your department.')
    .max(100, 'Department name is too long.'),
  yearOfStudy: z
    .string({ required_error: 'Select your year of study.' })
    .trim()
    .min(1, 'Select your year of study.')
    .max(30, 'Year of study is too long.'),
  email: z
    .string({ required_error: 'Enter your email address.' })
    .trim()
    .toLowerCase()
    .max(120, 'Email is too long.')
    .email('Enter a valid email address, like name@college.edu.'),
  level: z.enum(['UG', 'PG'], { errorMap: () => ({ message: 'Choose UG or PG.' }) }),
  events: z.preprocess(
    normalizeEventsField,
    z
      .array(z.string().trim().min(1).max(100), { required_error: 'Select at least one event.' })
      .min(1, 'Select at least one event.')
      .max(12, 'Too many events selected.')
      .transform((arr) => [...new Set(arr)])
  ),
  transactionRef: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Za-z0-9]{6,30}$/, 'Enter the 6–30 character transaction or UTR number from your payment app.')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  // Honeypot: real users never see or fill this field.
  website: z.string().max(0).optional(),
});

const paymentStatusLookupSchema = z.object({
  registrationId: z
    .string({ required_error: 'Enter your Registration ID.' })
    .trim()
    .toUpperCase()
    .regex(/^MM27-[A-Z0-9]{8}$/, 'Enter a valid Registration ID (e.g. MM27-7K3Q9XZA).'),
  email: z
    .string({ required_error: 'Enter your registered email address.' })
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.').max(200),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z
    .string()
    .min(10, 'Use at least 10 characters.')
    .max(200)
    .regex(/[a-z]/, 'Include a lowercase letter.')
    .regex(/[A-Z]/, 'Include an uppercase letter.')
    .regex(/\d/, 'Include a number.'),
});

const statusSchema = z.object({
  status: z.enum(['registered', 'attended', 'completed', 'not_completed']),
});

const bulkStatusSchema = statusSchema.extend({
  ids: z.array(objectId).min(1).max(200),
});

const paymentUpdateSchema = z.object({
  status: z.enum(['pending', 'verified', 'rejected']),
  note: z.string().trim().max(500).optional(),
});

const paymentRejectSchema = z.object({
  reason: z
    .string({ required_error: 'Enter a rejection reason.' })
    .trim()
    .min(3, 'Enter a rejection reason (at least 3 characters).')
    .max(500, 'Rejection reason is too long.'),
});

const eventSchema = z.object({
  name: z.string().trim().min(2, 'Enter an event name.').max(100),
  category: z.enum(['UG', 'PG', 'Common']),
  description: z.string().trim().max(2000).default(''),
  rules: z.array(z.string().trim().min(1).max(400)).max(30).default([]),
  coordinators: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(80),
        role: z.string().trim().max(80).optional().default(''),
        phone: z.string().trim().max(20).optional().default(''),
      })
    )
    .max(10)
    .default([]),
  isActive: z.boolean().default(true),
  order: z.number().int().min(0).max(1000).default(0),
});

const listQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  college: z.string().trim().max(120).optional(),
  level: z.enum(['UG', 'PG']).optional(),
  event: objectId.optional(),
  status: z.enum(['registered', 'attended', 'completed', 'not_completed']).optional(),
  payment: z.enum(['pending', 'verified', 'rejected']).optional(),
  certificate: z.enum(['none', 'pending', 'sent', 'failed']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(25),
});

const paymentListQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  category: z.enum(['UG', 'PG']).optional(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

module.exports = {
  objectId,
  registerSchema,
  paymentStatusLookupSchema,
  loginSchema,
  changePasswordSchema,
  statusSchema,
  bulkStatusSchema,
  paymentUpdateSchema,
  paymentRejectSchema,
  eventSchema,
  listQuerySchema,
  paymentListQuerySchema,
};
```

### `server/test/workflow.test.js`

```js
/**
 * End-to-end workflow test:
 * Registration (UG & PG with multipart screenshot upload) -> DB -> Payment Status Tracking
 * -> Admin login & screenshot access -> Approve / Reject with reason -> Certificates -> Email -> Exports.
 * Uses TEST_MONGODB_URI if provided, otherwise starts an isolated in-memory MongoDB instance.
 */
const os = require('os');
const path = require('path');
const fs = require('fs');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-'.padEnd(48, 'x');
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = '2526';
process.env.SMTP_SECURE = 'false';
process.env.SMTP_ALLOW_INSECURE = 'true';
process.env.SMTP_USER = 'user';
process.env.SMTP_PASS = 'pass';
process.env.EMAIL_FROM = 'Mind Merge 2K27 <noreply@test.local>';
process.env.UPI_ID = 'mindmerge@upi';
process.env.PAYMENT_ENABLED = 'true';
process.env.MAX_UPLOAD_MB = '1';
const testUploadDir = path.join(os.tmpdir(), `mm_test_uploads_${Date.now()}`);
process.env.UPLOAD_DIR = testUploadDir;

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { SMTPServer } = require('smtp-server');
const { simpleParser } = require('mailparser');

const { connectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const S = require('../src/config/symposium');
const { Event, AdminUser, Student, Payment, Registration, ParticipationStatus, Certificate, AdminAuditLog } = require('../src/models');

// Minimal valid 1x1 PNG and JPEG byte buffers for realistic multipart upload tests
const VALID_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);
const VALID_JPG = Buffer.from('ffd8ffe000104a46494600010101004800480000ffd9', 'hex');
const FAKE_EXE_AS_PNG = Buffer.from('4d5a90000300000004000000ffff0000', 'hex'); // MZ executable header

const inbox = [];
let mongod;
let smtp;
let server;
let url;
let adminToken;
let coordToken;

function startSmtp() {
  return new Promise((resolve) => {
    smtp = new SMTPServer({
      authOptional: true,
      allowInsecureAuth: true,
      disabledCommands: ['STARTTLS'],
      onAuth: (auth, session, cb) => cb(null, { user: auth.username }),
      onData(stream, session, cb) {
        simpleParser(stream).then((m) => {
          inbox.push(m);
          cb();
        });
      },
    });
    smtp.listen(2526, '127.0.0.1', resolve);
  });
}
const stopSmtp = () => new Promise((r) => smtp.close(r));

async function api(pathStr, { method = 'GET', body, formData, token, raw } = {}) {
  const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  let payload;
  if (formData) {
    payload = formData;
  } else if (body) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(url + pathStr, { method, headers, body: payload });
  if (raw) return res;
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json };
}

function makeForm(fields, file = { buffer: VALID_PNG, name: 'receipt.png', type: 'image/png' }) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => {
    if (v === undefined) return;
    if (Array.isArray(v)) v.forEach((item) => fd.append(k, item));
    else fd.append(k, String(v));
  });
  if (file) {
    fd.append('screenshot', new Blob([file.buffer], { type: file.type }), file.name);
  }
  return fd;
}

const studentA = {
  name: 'Aarthi Subramanian',
  rollNumber: '21cs101',
  mobileNumber: '9876543210',
  college: 'Kongu Arts & Science College',
  department: 'BBA',
  yearOfStudy: '3rd Year',
  email: 'Aarthi@Example.com',
  level: 'UG',
  events: ['business-quiz', 'ipl-auction'],
  transactionRef: 'UTR123456789012',
};

const studentPG = {
  name: 'Karthik Rajan',
  rollNumber: '25MBA042',
  mobileNumber: '9842211223',
  college: 'PSG Institute of Management',
  department: 'MBA Finance',
  yearOfStudy: '1st Year',
  email: 'karthik.pg@example.com',
  level: 'PG',
  events: ['best-ceo', 'corporate-walk'],
  transactionRef: 'PGUTR9988776655',
};

before(async () => {
  await startSmtp();
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    mongod = await MongoMemoryServer.create();
    uri = mongod.getUri();
  } else {
    uri = `${uri}/mm_test_${Date.now()}`;
  }
  process.env.MONGODB_URI = uri;
  await connectDB(uri);
  for (const [i, e] of S.events.entries()) await Event.create({ ...e, slug: Event.slugify(e.name), order: i + 1 });
  await AdminUser.create({ name: 'Boss', email: 'admin@test.local', passwordHash: await AdminUser.hashPassword('Str0ngPassword!'), role: 'superadmin' });
  await AdminUser.create({ name: 'Helper', email: 'coord@test.local', passwordHash: await AdminUser.hashPassword('Str0ngPassword!'), role: 'coordinator' });
  server = createApp().listen(0);
  url = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  if (server) server.close();
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect().catch(() => {});
  if (mongod) await mongod.stop().catch(() => {});
  await stopSmtp().catch(() => {});
  await fs.promises.rm(testUploadDir, { recursive: true, force: true }).catch(() => {});
});

test('public config and events expose UG/PG QR images and flyer fees', async () => {
  const cfg = await api('/public/config');
  assert.equal(cfg.status, 200);
  assert.equal(cfg.body.venue, 'Placement Auditorium');
  assert.deepEqual(cfg.body.fees.online, { UG: 100, PG: 150 });
  assert.equal(cfg.body.payment.enabled, true);
  assert.equal(cfg.body.payment.qrImages.UG, '/qr/ug-payment-qr.png');
  assert.equal(cfg.body.payment.qrImages.PG, '/qr/pg-payment-qr.png');
  assert.equal(cfg.body.payment.maxUploadMb, 1);

  const ev = await api('/public/events');
  assert.equal(ev.body.events.length, 9);
  assert.ok(ev.body.events.find((e) => e.slug === 'content-creation-poster-meme-creation'));
});

test('registration validation, eligibility, and invalid screenshot uploads are rejected', async () => {
  let r = await api('/public/registrations', { method: 'POST', formData: makeForm({ ...studentA, email: 'not-an-email' }) });
  assert.equal(r.status, 400);
  assert.ok(r.body.errors.email);

  r = await api('/public/registrations', { method: 'POST', formData: makeForm({ ...studentA, mobileNumber: '123' }) });
  assert.equal(r.status, 400);
  assert.ok(r.body.errors.mobileNumber);

  r = await api('/public/registrations', { method: 'POST', formData: makeForm({ ...studentA, events: ['best-ceo'] }) });
  assert.equal(r.status, 400, 'UG student cannot join a PG event');

  r = await api('/public/registrations', { method: 'POST', formData: makeForm({ ...studentA, transactionRef: undefined }) });
  assert.equal(r.status, 400, 'transaction ref required');

  r = await api('/public/registrations', { method: 'POST', formData: makeForm(studentA, null) });
  assert.equal(r.status, 400, 'screenshot required');

  r = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(studentA, { buffer: FAKE_EXE_AS_PNG, name: 'malware.exe', type: 'application/x-msdownload' }),
  });
  assert.equal(r.status, 400, 'executable mime/ext rejected');

  r = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(studentA, { buffer: FAKE_EXE_AS_PNG, name: 'disguised.png', type: 'image/png' }),
  });
  assert.equal(r.status, 400, 'disguised non-PNG magic bytes rejected');

  r = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(studentA, { buffer: Buffer.alloc(1024 * 1024 + 100), name: 'huge.png', type: 'image/png' }),
  });
  assert.equal(r.status, 413, 'oversized file rejected');

  r = await api('/public/registrations', { method: 'POST', formData: makeForm({ ...studentA, website: 'http://spam' }) });
  assert.equal(r.status, 400, 'honeypot');

  assert.equal(await Student.countDocuments(), 0, 'nothing stored for invalid input');
  assert.equal(await Payment.countDocuments(), 0, 'no payment stored for invalid input');
});

let ugRegId;
let pgRegId;
let ugPaymentId;
let pgPaymentId;

test('UG and PG registration with valid screenshots create PENDING payments and send confirmation email', async () => {
  const r = await api('/public/registrations', { method: 'POST', formData: makeForm(studentA) });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.match(r.body.message, /awaiting admin verification/i);
  assert.equal(r.body.registrations.length, 2);
  ugRegId = r.body.registrations[0].registrationId;
  ugPaymentId = r.body.payment.id;
  assert.equal(r.body.payment.amount, 100);
  assert.equal(r.body.payment.status, 'PENDING');
  assert.match(r.body.payment.paymentId, /^PAY-[A-Z0-9]{8}$/);

  const s = await Student.findOne({ email: 'aarthi@example.com' });
  assert.ok(s);
  assert.equal(s.rollNumber, '21CS101');
  assert.equal(s.mobileNumber, '9876543210');
  assert.equal(s.department, 'BBA');
  assert.equal(s.yearOfStudy, '3rd Year');

  const pDoc = await Payment.findById(ugPaymentId);
  assert.equal(pDoc.status, 'PENDING');
  assert.equal(pDoc.category, 'UG');
  assert.equal(pDoc.transactionId, 'UTR123456789012');
  assert.ok(pDoc.screenshot.relativePath.endsWith('.png'));
  assert.ok(fs.existsSync(path.join(testUploadDir, pDoc.screenshot.relativePath)));

  // PG registration with JPG screenshot
  const rPg = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(studentPG, { buffer: VALID_JPG, name: 'pg-receipt.jpg', type: 'image/jpeg' }),
  });
  assert.equal(rPg.status, 201, JSON.stringify(rPg.body));
  assert.equal(rPg.body.payment.amount, 150);
  assert.equal(rPg.body.payment.status, 'PENDING');
  pgRegId = rPg.body.registrations[0].registrationId;
  pgPaymentId = rPg.body.payment.id;

  const mail = inbox.find((m) => /You're registered/.test(m.subject) && m.to.value[0].address === 'aarthi@example.com');
  assert.ok(mail, 'confirmation email delivered');
  assert.ok(mail.html.includes(ugRegId));
});

test('student payment status tracking returns PENDING and prevents unauthorized enumeration', async () => {
  const bad = await api('/public/payment-status', {
    method: 'POST',
    body: { registrationId: ugRegId, email: 'wrong@example.com' },
  });
  assert.equal(bad.status, 404);

  const ok = await api('/public/payment-status', {
    method: 'POST',
    body: { registrationId: ugRegId, email: 'aarthi@example.com' },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.payment.status, 'PENDING');
  assert.equal(ok.body.payment.statusMessage, 'Your payment is awaiting verification by the admin.');
});

test('duplicates are blocked (same event, same email, same roll number, reused UTR)', async () => {
  let r = await api('/public/registrations', { method: 'POST', formData: makeForm({ ...studentA, events: ['business-quiz'] }) });
  assert.equal(r.status, 409);

  r = await api('/public/registrations', { method: 'POST', formData: makeForm({ ...studentA, rollNumber: '21CS999', events: ['best-marketer'] }) });
  assert.equal(r.status, 409, 'same email, different roll number');

  r = await api('/public/registrations', { method: 'POST', formData: makeForm({ ...studentA, email: 'other@example.com', events: ['best-marketer'] }) });
  assert.equal(r.status, 409, 'same roll number + college, different email');

  r = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm({ ...studentA, name: 'New Person', rollNumber: '22CS5', email: 'new@example.com', events: ['best-marketer'] }),
  });
  assert.equal(r.status, 409, 'UTR already used');
});

test('a returning student can add another event without a second fee or screenshot', async () => {
  const r = await api('/public/registrations', {
    method: 'POST',
    body: { ...studentA, events: ['best-marketer'], transactionRef: 'UTR123456789012' },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(await Student.countDocuments(), 2);
  assert.equal(await Registration.countDocuments(), 5);
});

test('admin routes and payment screenshots are strictly protected; login, lockout and roles hold', async () => {
  assert.equal((await api('/admin/stats')).status, 401);
  assert.equal((await api('/admin/payments')).status, 401);
  assert.equal((await api(`/admin/payments/${ugPaymentId}/screenshot`)).status, 401);
  assert.equal((await api(`/admin/payments/${ugPaymentId}/approve`, { method: 'POST' })).status, 401);
  assert.equal((await api(`/admin/payments/${pgPaymentId}/reject`, { method: 'POST', body: { reason: 'x' } })).status, 401);

  const ok = await api('/admin/auth/login', { method: 'POST', body: { email: 'ADMIN@test.local', password: 'Str0ngPassword!' } });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
  assert.equal(JSON.stringify(ok.body).includes('passwordHash'), false);
  adminToken = ok.body.token;
  coordToken = (await api('/admin/auth/login', { method: 'POST', body: { email: 'coord@test.local', password: 'Str0ngPassword!' } })).body.token;

  for (let i = 0; i < 5; i++) await api('/admin/auth/login', { method: 'POST', body: { email: 'coord@test.local', password: 'bad' } });
  assert.equal((await api('/admin/auth/login', { method: 'POST', body: { email: 'coord@test.local', password: 'Str0ngPassword!' } })).status, 423);
  await AdminUser.updateOne({ email: 'coord@test.local' }, { $unset: { lockUntil: 1 } });

  const evBody = { name: 'Treasure Hunt', category: 'Common', description: '', rules: [], coordinators: [], isActive: true, order: 10 };
  assert.equal((await api('/admin/events', { method: 'POST', token: coordToken, body: evBody })).status, 403);
  assert.equal((await api('/admin/events', { method: 'POST', token: adminToken, body: evBody })).status, 201);
});

test('admin payment screenshot viewing, approval, rejection with reason, and audit logging', async () => {
  const shotRes = await api(`/admin/payments/${ugPaymentId}/screenshot`, { token: adminToken, raw: true });
  assert.equal(shotRes.status, 200);
  assert.equal(shotRes.headers.get('content-type'), 'image/png');
  assert.match(shotRes.headers.get('cache-control'), /no-store/);

  // Approve UG payment
  const mailBefore = inbox.length;
  const appRes = await api(`/admin/payments/${ugPaymentId}/approve`, { method: 'POST', token: adminToken });
  assert.equal(appRes.status, 200, JSON.stringify(appRes.body));
  assert.equal(appRes.body.payment.status, 'APPROVED');
  assert.ok(appRes.body.payment.verifiedAt);
  assert.equal(appRes.body.payment.verificationHistory.length, 2);

  // Repeated approval or rejecting an approved payment is blocked
  assert.equal((await api(`/admin/payments/${ugPaymentId}/approve`, { method: 'POST', token: adminToken })).status, 409);
  assert.equal((await api(`/admin/payments/${ugPaymentId}/reject`, { method: 'POST', token: adminToken, body: { reason: 'Too late' } })).status, 409);

  // Student status reflects APPROVED
  const ugStatus = await api('/public/payment-status', { method: 'POST', body: { registrationId: ugRegId, email: 'aarthi@example.com' } });
  assert.equal(ugStatus.body.payment.status, 'APPROVED');
  assert.equal(ugStatus.body.payment.statusMessage, 'Your payment has been verified successfully. Your registration is confirmed.');

  // Rejection requires reason
  assert.equal((await api(`/admin/payments/${pgPaymentId}/reject`, { method: 'POST', token: adminToken, body: { reason: '' } })).status, 400);

  // Reject PG payment with valid reason
  const rejRes = await api(`/admin/payments/${pgPaymentId}/reject`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'UTR number did not match bank statement.' },
  });
  assert.equal(rejRes.status, 200);
  assert.equal(rejRes.body.payment.status, 'REJECTED');
  assert.equal(rejRes.body.payment.rejectionReason, 'UTR number did not match bank statement.');

  // Student status reflects REJECTED + reason
  const pgStatus = await api('/public/payment-status', { method: 'POST', body: { registrationId: pgRegId, email: 'karthik.pg@example.com' } });
  assert.equal(pgStatus.body.payment.status, 'REJECTED');
  assert.equal(pgStatus.body.payment.statusMessage, 'Your payment verification was rejected.');
  assert.equal(pgStatus.body.payment.rejectionReason, 'UTR number did not match bank statement.');

  // Emails delivered for both approval and rejection
  const decisionMails = inbox.slice(mailBefore);
  assert.ok(decisionMails.find((m) => /Payment Verified/.test(m.subject) && m.to.value[0].address === 'aarthi@example.com'));
  const rejMail = decisionMails.find((m) => /Payment Verification Rejected/.test(m.subject) && m.to.value[0].address === 'karthik.pg@example.com');
  assert.ok(rejMail && rejMail.html.includes('UTR number did not match bank statement.'));

  // Audit logs recorded
  assert.ok((await AdminAuditLog.countDocuments({ action: 'PAYMENT_APPROVED' })) >= 1);
  assert.ok((await AdminAuditLog.countDocuments({ action: 'PAYMENT_REJECTED' })) >= 1);
});

let regQuiz;
test('certificates generate once on Completed, stats and filters work', async () => {
  const list = await api('/admin/registrations?search=21cs101', { token: adminToken });
  assert.equal(list.body.total, 3);
  regQuiz = list.body.items.find((r) => r.event.slug === 'business-quiz');

  const r = await api(`/admin/registrations/${regQuiz.id}/status`, { method: 'PATCH', token: adminToken, body: { status: 'completed' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.certificate.created, true);
  assert.equal(r.body.certificate.sent, true);

  const stats = (await api('/admin/stats', { token: adminToken })).body;
  assert.equal(stats.totalStudents, 2);
  assert.equal(stats.ugStudents, 1);
  assert.equal(stats.pgStudents, 1);
  assert.equal(stats.ugRegistrations, 3);
  assert.equal(stats.pgRegistrations, 2);
  assert.equal(stats.payments.approved, 1);
  assert.equal(stats.payments.rejected, 1);
  assert.equal(stats.payments.pending, 0);
  assert.equal(stats.payments.verifiedAmount, 100);

  assert.equal((await api('/admin/registrations?level=UG', { token: adminToken })).body.total, 3);
  assert.equal((await api('/admin/registrations?level=PG', { token: adminToken })).body.total, 2);
  assert.equal((await api('/admin/payments?category=PG&status=REJECTED', { token: adminToken })).body.total, 1);

  const csv = await api('/admin/export?format=csv', { token: adminToken, raw: true });
  const text = await csv.text();
  assert.match(text, /Mobile number/);
  assert.match(text, /9876543210/);
});

test('public endpoints never expose student data', async () => {
  const blob = JSON.stringify([(await api('/public/events')).body, (await api('/public/config')).body]);
  assert.equal(/aarthi|21CS101|9876543210|example\.com/i.test(blob), false);
  assert.equal((await api('/public/registrations')).status, 404);
});
```

### `client/.env.example`

```dotenv
# Leave empty in development (the Vite dev server proxies /api to http://localhost:5000).
# In production set the full API URL, e.g. https://mind-merge-api.onrender.com/api
VITE_API_URL=
```

### `client/index.html`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="apple-touch-icon" href="/favicon.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#1d3fa8" />
    <meta name="description" content="Mind Merge 2K27: National Level Talent Fest for UG and PG students at Nandha Engineering College, Erode. 21 January 2027." />
    <title>Mind Merge 2K27 | National Level Talent Fest</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

### `client/package.json`

```json
{
  "name": "mind-merge-2k27-client",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@fontsource/outfit": "^5.0.8",
    "@fontsource/space-mono": "^5.0.8",
    "framer-motion": "^11.3.0",
    "qrcode.react": "^4.0.1",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.25.1"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.1",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.39",
    "tailwindcss": "^3.4.6",
    "vite": "^5.3.4"
  }
}
```

### `client/postcss.config.js`

```js
export default { plugins: { tailwindcss: {}, autoprefixer: {} } };
```

### `client/src/App.jsx`

```jsx
import { Outlet, Route, Routes, useLocation, Link } from 'react-router-dom';
import { useEffect } from 'react';
import Background from './components/Background';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import About from './pages/About';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import Register from './pages/Register';
import PaymentStatus from './pages/PaymentStatus';
import Contact from './pages/Contact';
import AdminLayout from './pages/admin/AdminLayout';
import Login from './pages/admin/Login';
import Overview from './pages/admin/Overview';
import Registrations from './pages/admin/Registrations';
import Payments from './pages/admin/Payments';
import EventsAdmin from './pages/admin/EventsAdmin';
import Account from './pages/admin/Account';

function PublicLayout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="relative min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-lime focus:px-4 focus:py-2 focus:text-night">Skip to content</a>
      <Background />
      <Navbar />
      <div id="main" tabIndex={-1}><Outlet /></div>
      <Footer />
    </div>
  );
}

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-4xl font-extrabold">Page not found</h1>
      <p className="mt-2 text-white/75">The page you are looking for does not exist.</p>
      <Link to="/" className="btn btn-primary mt-6">Go to the home page</Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:slug" element={<EventDetail />} />
        <Route path="/register" element={<Register />} />
        <Route path="/status" element={<PaymentStatus />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/admin/login" element={<Login />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Overview />} />
        <Route path="registrations" element={<Registrations />} />
        <Route path="payments" element={<Payments />} />
        <Route path="events" element={<EventsAdmin />} />
        <Route path="account" element={<Account />} />
      </Route>
    </Routes>
  );
}
```

### `client/src/components/Background.jsx`

```jsx
// Fixed, decorative backdrop for the public site: the flyer's blue-to-violet wash with slow drifting orbs.
export default function Background() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-royal via-[#33309f] to-grape">
      <div className="orb-a absolute -left-32 top-10 h-[34rem] w-[34rem] rounded-full bg-sky/25 blur-[110px]" />
      <div className="orb-b absolute -right-24 top-1/3 h-[30rem] w-[30rem] rounded-full bg-flame/20 blur-[120px]" />
      <div className="orb-a absolute bottom-[-10rem] left-1/3 h-[28rem] w-[28rem] rounded-full bg-grape-400/30 blur-[110px]" />
      <svg className="ring-spin absolute -right-48 -top-48 h-[44rem] w-[44rem] opacity-[0.12]" viewBox="0 0 200 200" fill="none" stroke="#fff">
        <circle cx="100" cy="100" r="96" strokeWidth=".6" strokeDasharray="2 5" />
        <circle cx="100" cy="100" r="70" strokeWidth=".6" />
        <circle cx="100" cy="100" r="44" strokeWidth=".6" strokeDasharray="1 3" />
      </svg>
      <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
    </div>
  );
}
```

### `client/src/components/Countdown.jsx`

```jsx
import { useEffect, useState } from 'react';

const DAY = 86400000;

function parts(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

export default function Countdown({ target }) {
  const t = new Date(target).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = t - now;

  if (diff <= 0) {
    return (
      <p className="rounded-xl bg-night px-4 py-3 text-center font-semibold text-lime">
        {now < t + DAY ? 'Mind Merge 2K27 is happening today.' : 'Mind Merge 2K27 has concluded. Thank you for joining us.'}
      </p>
    );
  }
  const p = parts(diff);
  const cells = [['Days', p.d], ['Hours', p.h], ['Minutes', p.m], ['Seconds', p.s]];
  return (
    <div role="timer" aria-label={`${p.d} days, ${p.h} hours, ${p.m} minutes to go`} className="grid grid-cols-4 gap-2">
      {cells.map(([label, v]) => (
        <div key={label} className="rounded-xl bg-night px-1 py-3 text-center text-white">
          <div className="font-mono text-2xl font-bold tabular-nums sm:text-3xl">{String(v).padStart(2, '0')}</div>
          <div className="mt-0.5 text-[11px] text-white/70">{label}</div>
        </div>
      ))}
    </div>
  );
}
```

### `client/src/components/EventCard.jsx`

```jsx
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { categoryLabel } from '../lib/format';

export const accent = {
  UG: { bar: 'bg-flame', pill: 'bg-flame text-night' },
  PG: { bar: 'bg-sky', pill: 'bg-sky text-night' },
  Common: { bar: 'bg-lime', pill: 'bg-lime text-night' },
};

export default function EventCard({ event }) {
  const a = accent[event.category];
  return (
    <motion.article
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm"
    >
      <span className={`absolute inset-y-0 left-0 w-1.5 ${a.bar}`} aria-hidden="true" />
      <div className="flex flex-1 flex-col p-6 pl-7">
        <span className={`badge self-start ${a.pill}`}>{categoryLabel(event.category)}</span>
        <h3 className="mt-3 text-xl font-bold leading-snug">
          <Link to={`/events/${event.slug}`} className="hover:underline">{event.name}</Link>
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-white/75">
          {event.description ? event.description.slice(0, 140) + (event.description.length > 140 ? '…' : '') : 'The organizers will share the description and rules for this event.'}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link to={`/register?event=${event.slug}`} className="btn btn-primary btn-sm">Register for this event</Link>
          <Link to={`/events/${event.slug}`} className="btn btn-ghost btn-sm">Details</Link>
        </div>
      </div>
    </motion.article>
  );
}
```

### `client/src/components/Footer.jsx`

```jsx
import { Link } from 'react-router-dom';
import Logo from './Logo';
import { useData } from '../DataContext';

export default function Footer() {
  const { config } = useData();
  return (
    <footer className="mt-24 border-t border-white/15 bg-night/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-white/70">{config?.tagline || 'Think Together, Lead Tomorrow – 2027'}</p>
        </div>
        <div className="text-sm text-white/75">
          <img src="/nec-logo.png" alt="Nandha Engineering College logo" width="92" height="60" className="mb-3 h-14 w-auto" />
          <p className="font-semibold text-white">{config?.department?.name || 'Nandha Business School'}</p>
          <p>{config?.college?.name || 'Nandha Engineering College (Autonomous)'}</p>
          <p>{config?.college?.place || 'Erode, Tamil Nadu'}</p>
          {config?.college?.website && (
            <a className="mt-2 inline-block text-sky underline-offset-4 hover:underline" href={config.college.website} target="_blank" rel="noreferrer">
              {config.college.websiteLabel}
            </a>
          )}
        </div>
        <nav aria-label="Footer" className="flex flex-col gap-1.5 text-sm text-white/75">
          <Link className="hover:text-white" to="/events">Events</Link>
          <Link className="hover:text-white" to="/register">Register</Link>
          <Link className="hover:text-white" to="/status">Check payment status</Link>
          <Link className="hover:text-white" to="/contact">Contact</Link>
          <Link className="text-white/45 hover:text-white" to="/admin">Organizer sign in</Link>
        </nav>
      </div>
    </footer>
  );
}
```

### `client/src/components/Logo.jsx`

```jsx
/** Brand artwork lives in client/public: logo.png (full logo incl. 2K27, transparent), logo-mark.png (bubble icon), favicon.png. */
export function LogoMark({ size = 36 }) {
  return <img src="/logo-mark.png" alt="" aria-hidden="true" width={size} height={Math.round(size * 0.71)} className="shrink-0 object-contain" />;
}

export default function Logo({ className = '', height = 60 }) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img src="/logo.png" alt="Mind Merge 2K27" width={Math.round(height * 1.258)} height={height} style={{ height }} className="w-auto" />
    </span>
  );
}
```

### `client/src/components/Navbar.jsx`

```jsx
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Logo from './Logo';

const links = [
  ['/', 'Home'],
  ['/about', 'About'],
  ['/events', 'Events'],
  ['/status', 'Check Status'],
  ['/contact', 'Contact'],
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  const linkCls = ({ isActive }) =>
    `rounded-full px-4 py-2 text-[15px] font-medium transition ${isActive ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`;

  return (
    <header className={`sticky top-0 z-50 transition ${scrolled || open ? 'bg-night/85 backdrop-blur-md shadow-lg shadow-black/20' : ''}`}>
      <nav aria-label="Main" className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" aria-label="Mind Merge 2K27 home"><Logo /></Link>
        <div className="hidden items-center gap-1 md:flex">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={linkCls}>{label}</NavLink>
          ))}
          <Link to="/register" className="btn btn-primary ml-3 !py-2">Register now</Link>
        </div>
        <button
          type="button"
          className="rounded-lg p-2 text-white hover:bg-white/10 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden md:hidden"
          >
            <div className="flex flex-col gap-1 px-4 pb-4">
              {links.map(([to, label]) => (
                <NavLink key={to} to={to} end={to === '/'} className={linkCls}>{label}</NavLink>
              ))}
              <Link to="/register" className="btn btn-primary mt-2">Register now</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
```

### `client/src/components/ui.jsx`

```jsx
import { motion } from 'framer-motion';

export function PageShell({ children, className = '' }) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`mx-auto max-w-6xl px-4 pb-4 pt-8 sm:px-6 ${className}`}
    >
      {children}
    </motion.main>
  );
}

export function Spinner({ label = 'Loading' }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-white/80">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
      <span>{label}…</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div role="alert" className="mx-auto my-10 max-w-lg rounded-2xl border border-red-300/40 bg-red-500/15 p-6 text-center">
      <p className="font-semibold">We couldn't load this page.</p>
      <p className="mt-1 text-sm text-white/80">{message}</p>
      {onRetry && <button type="button" onClick={onRetry} className="btn btn-primary btn-sm mt-4">Try again</button>}
    </div>
  );
}

export function Gate({ children }) {
  // Shows loading/error state of the shared config + events fetch.
  return children;
}
```

### `client/src/DataContext.jsx`

```jsx
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from './lib/api';

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);

export function DataProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [events, setEvents] = useState([]);
  const [state, setState] = useState({ loading: true, error: null });

  const load = useCallback(async () => {
    setState({ loading: true, error: null });
    try {
      const [c, e] = await Promise.all([api.config(), api.events()]);
      setConfig(c);
      setEvents(e.events);
      setState({ loading: false, error: null });
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return <Ctx.Provider value={{ config, events, ...state, reload: load }}>{children}</Ctx.Provider>;
}
```

### `client/src/index.css`

```css
@import '@fontsource/outfit/300.css';
@import '@fontsource/outfit/400.css';
@import '@fontsource/outfit/500.css';
@import '@fontsource/outfit/600.css';
@import '@fontsource/outfit/700.css';
@import '@fontsource/outfit/800.css';
@import '@fontsource/space-mono/400.css';
@import '@fontsource/space-mono/700.css';

@tailwind base;
@tailwind components;
@tailwind utilities;

html { scroll-behavior: smooth; scroll-padding-top: 5rem; }
body { @apply bg-night font-sans text-white antialiased; }
:focus-visible { outline: 3px solid #e6f04c; outline-offset: 2px; border-radius: 6px; }

@layer components {
  .btn { @apply inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-60; }
  .btn-primary { @apply bg-flame text-night hover:bg-flame-600 hover:-translate-y-0.5 active:translate-y-0; }
  .btn-ghost { @apply border border-white/40 text-white hover:bg-white/10 hover:border-white; }
  .btn-dark { @apply bg-royal text-white hover:bg-royal-700; }
  .btn-outline-dark { @apply border border-slate-300 bg-white text-slate-800 hover:bg-slate-50; }
  .btn-sm { @apply px-3.5 py-1.5 text-sm; }
  .field { @apply w-full rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-white placeholder-white/50 transition focus:border-sky focus:bg-white/15 focus:outline-none; }
  .field-error { @apply border-red-300 bg-red-500/10; }
  .light-field { @apply w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-royal focus:outline-none focus:ring-2 focus:ring-royal/20; }
  .badge { @apply inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold; }
}

/* Hero background: slow drifting orbs. One quiet loop; disabled for reduced motion. */
@keyframes drift-a { 0%,100% { transform: translate3d(0,0,0) scale(1); } 50% { transform: translate3d(5%, 8%, 0) scale(1.08); } }
@keyframes drift-b { 0%,100% { transform: translate3d(0,0,0) scale(1); } 50% { transform: translate3d(-7%, -5%, 0) scale(1.12); } }
@keyframes spin-slow { to { transform: rotate(360deg); } }
.orb-a { animation: drift-a 18s ease-in-out infinite; }
.orb-b { animation: drift-b 22s ease-in-out infinite; }
.ring-spin { animation: spin-slow 90s linear infinite; }

@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .orb-a, .orb-b, .ring-spin { animation: none; }
  *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
```

### `client/src/lib/api.js`

```js
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'mm_admin_token';

export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors || {};
  }
}

export const auth = {
  get: () => { try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t) => { try { sessionStorage.setItem(TOKEN_KEY, t); } catch { /* storage unavailable */ } },
  clear: () => { try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ } },
};

async function request(path, { method = 'GET', body, admin = false, blob = false } = {}) {
  const headers = {};
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body && !isFormData) headers['Content-Type'] = 'application/json';
  if (admin && auth.get()) headers.Authorization = `Bearer ${auth.get()}`;
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your internet connection and try again.', 0);
  }
  if (!res.ok) {
    let data = {};
    try { data = await res.json(); } catch { /* not JSON */ }
    if (res.status === 401 && admin) {
      auth.clear();
      window.dispatchEvent(new Event('mm:signed-out'));
    }
    throw new ApiError(data.message || `Request failed (${res.status}).`, res.status, data.errors);
  }
  if (blob) {
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = /filename="?([^"]+)"?/.exec(disposition);
    return { blob: await res.blob(), filename: match ? match[1] : 'download' };
  }
  return res.json();
}

export const api = {
  config: () => request('/public/config'),
  events: () => request('/public/events'),
  event: (slug) => request(`/public/events/${encodeURIComponent(slug)}`),
  register: (body) => request('/public/registrations', { method: 'POST', body }),
  paymentStatus: (body) => request('/public/payment-status', { method: 'POST', body }),
};

const qs = (params = {}) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const admin = {
  login: (email, password) => request('/admin/auth/login', { method: 'POST', body: { email, password } }),
  logout: () => request('/admin/auth/logout', { method: 'POST', admin: true }),
  me: () => request('/admin/auth/me', { admin: true }),
  changePassword: (body) => request('/admin/auth/change-password', { method: 'POST', body, admin: true }),
  stats: () => request('/admin/stats', { admin: true }),
  colleges: () => request('/admin/colleges', { admin: true }),
  registrations: (params) => request(`/admin/registrations${qs(params)}`, { admin: true }),
  setStatus: (id, status) => request(`/admin/registrations/${id}/status`, { method: 'PATCH', body: { status }, admin: true }),
  bulkStatus: (ids, status) => request('/admin/registrations/bulk-status', { method: 'POST', body: { ids, status }, admin: true }),
  setPayment: (studentId, status, note) => request(`/admin/students/${studentId}/payment`, { method: 'PATCH', body: { status, note }, admin: true }),
  payments: (params) => request(`/admin/payments${qs(params)}`, { admin: true }),
  approvePayment: (paymentId) => request(`/admin/payments/${paymentId}/approve`, { method: 'POST', admin: true }),
  rejectPayment: (paymentId, reason) => request(`/admin/payments/${paymentId}/reject`, { method: 'POST', body: { reason }, admin: true }),
  fetchScreenshotUrl: async (paymentId) => {
    const { blob } = await request(`/admin/payments/${paymentId}/screenshot`, { admin: true, blob: true });
    return URL.createObjectURL(blob);
  },
  issueCertificate: (regId) => request(`/admin/registrations/${regId}/certificate`, { method: 'POST', admin: true }),
  resendCertificate: (certId) => request(`/admin/certificates/${certId}/resend`, { method: 'POST', admin: true }),
  events: () => request('/admin/events', { admin: true }),
  createEvent: (body) => request('/admin/events', { method: 'POST', body, admin: true }),
  updateEvent: (id, body) => request(`/admin/events/${id}`, { method: 'PUT', body, admin: true }),
  download: async (path, params) => {
    const { blob, filename } = await request(`${path}${qs(params)}`, { admin: true, blob: true });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
```

### `client/src/lib/format.js`

```js
export const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const fmtDate = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
export const statusLabel = (s) => ({ registered: 'Registered', attended: 'Attended', completed: 'Completed', not_completed: 'Not completed' }[s] || s);
export const categoryLabel = (c) => ({ UG: 'UG event', PG: 'PG event', Common: 'Open to UG and PG' }[c] || c);
```

### `client/src/lib/validate.js`

```js
const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_EXT_RE = /\.(jpe?g|png)$/i;

export function validateScreenshotFile(file, maxUploadMb = 5) {
  if (!file) return 'Upload your payment screenshot (JPG, JPEG, or PNG).';
  if (!ALLOWED_MIME.has(file.type) || !ALLOWED_EXT_RE.test(file.name || '')) {
    return 'Only JPG, JPEG, and PNG images are allowed.';
  }
  if (file.size > maxUploadMb * 1024 * 1024) {
    return `Screenshot must be ${maxUploadMb} MB or smaller.`;
  }
  return undefined;
}

// Mirrors the server-side rules so students get instant feedback. The server re-checks everything.
export function validateRegistration(v, { paymentEnabled, maxUploadMb = 5, screenshotFile = null }) {
  const e = {};
  const name = v.name.trim();
  if (name.length < 2) e.name = 'Enter your full name.';
  else if (!/^[\p{L}][\p{L}\p{M}\s.'-]*$/u.test(name)) e.name = 'Use letters, spaces, dots and hyphens only.';

  const roll = v.rollNumber.trim();
  if (!roll) e.rollNumber = 'Enter your roll number.';
  else if (roll.length < 3) e.rollNumber = 'Roll number looks too short.';
  else if (!/^[A-Za-z0-9][A-Za-z0-9\-/_.]*$/.test(roll)) e.rollNumber = 'Use letters, numbers and - / _ . only.';

  const mobile = v.mobileNumber.trim().replace(/[\s()-]/g, '');
  if (!mobile) e.mobileNumber = 'Enter your mobile number.';
  else if (!/^(?:\+91)?[6-9]\d{9}$|^\+?\d{10,15}$/.test(mobile)) e.mobileNumber = 'Enter a valid 10-digit mobile number.';

  if (v.college.trim().length < 3) e.college = 'Enter your college name.';
  if (v.department.trim().length < 2) e.department = 'Enter your department.';
  if (!v.yearOfStudy.trim()) e.yearOfStudy = 'Select your year of study.';

  const email = v.email.trim();
  if (!email) e.email = 'Enter your email address.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) e.email = 'Enter a valid email address, like name@college.edu.';

  if (!v.level) e.level = 'Choose UG or PG.';
  if (!v.events.length) e.events = 'Select at least one event.';

  if (paymentEnabled) {
    if (!v.transactionRef.trim()) e.transactionRef = 'Enter the transaction ID / UTR number from your payment.';
    else if (!/^[A-Za-z0-9]{6,30}$/.test(v.transactionRef.trim())) {
      e.transactionRef = 'Enter the 6–30 character transaction or UTR number from your payment app.';
    }
    const fileErr = validateScreenshotFile(screenshotFile, maxUploadMb);
    if (fileErr) e.screenshot = fileErr;
  }
  return e;
}
```

### `client/src/main.jsx`

```jsx
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { DataProvider } from './DataContext';
import { ToastProvider } from './Toast';
import './index.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <DataProvider>
          <App />
        </DataProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);
```

### `client/src/pages/About.jsx`

```jsx
import { Link } from 'react-router-dom';
import { useData } from '../DataContext';
import { PageShell, Spinner, ErrorBox } from '../components/ui';

export default function About() {
  const { config, events, loading, error, reload } = useData();
  if (loading) return <Spinner />;
  if (error || !config) return <ErrorBox message={error} onRetry={reload} />;
  const { contacts } = config;

  return (
    <PageShell>
      <h1 className="text-4xl font-extrabold sm:text-5xl">About Mind Merge 2K27</h1>
      <p className="mt-4 max-w-2xl text-lg text-white/80">
        Mind Merge is a {config.subtitle.toLowerCase()} {config.audience.toLowerCase()}, hosted by {config.department.name} at {config.college.name}, {config.college.place}.
        Its theme for 2027 is “{config.tagline.replace(' – 2027', '')}”.
      </p>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-white/15 bg-white/10 p-6">
          <h2 className="text-xl font-bold">When and where</h2>
          <p className="mt-2 text-white/80">{config.dateLabel}</p>
          <p className="text-white/80">{config.venue}</p>
          <p className="text-white/80">Registration desk opens at {config.registrationTime}</p>
        </div>
        <div className="rounded-2xl border border-white/15 bg-white/10 p-6">
          <h2 className="text-xl font-bold">What you get</h2>
          <ul className="mt-2 space-y-1 text-white/80">
            {config.perks.map((p) => <li key={p}>{p}</li>)}
            <li>A chance to win {config.prizes.toLowerCase()}</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-white/15 bg-white/10 p-6">
          <h2 className="text-xl font-bold">The events</h2>
          <p className="mt-2 text-white/80">
            {events.filter((e) => e.category === 'UG').length} for UG, {events.filter((e) => e.category === 'PG').length} for PG and {events.filter((e) => e.category === 'Common').length} common events for everyone.
          </p>
          <Link to="/events" className="mt-3 inline-block font-semibold text-sky hover:underline">See all events</Link>
        </div>
      </div>

      <section className="mt-14">
        <h2 className="text-2xl font-bold">The institution</h2>
        <p className="mt-3 max-w-3xl text-white/80">
          {config.college.name} is {config.college.affiliation.charAt(0).toLowerCase() + config.college.affiliation.slice(1)}. The college is celebrating 25 years of excellence under the line “{config.college.motto}”.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-bold">Leadership and organizers</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[contacts.principal, contacts.head, ...contacts.convenors].map((p) => (
            <div key={p.name} className="rounded-xl bg-white/10 p-4">
              <p className="font-semibold">{p.name}</p>
              <p className="text-sm text-white/70">{p.role}</p>
            </div>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
```

### `client/src/pages/admin/Account.jsx`

```jsx
import { useState } from 'react';
import { admin, ApiError } from '../../lib/api';
import { useAdmin } from './AdminLayout';
import { useToast } from '../../Toast';

export default function Account() {
  const { me } = useAdmin();
  const toast = useToast();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const v = {};
    if (!f.currentPassword) v.currentPassword = 'Enter your current password.';
    if (f.newPassword.length < 10 || !/[a-z]/.test(f.newPassword) || !/[A-Z]/.test(f.newPassword) || !/\d/.test(f.newPassword)) v.newPassword = 'Use at least 10 characters with a lowercase letter, an uppercase letter and a number.';
    if (f.confirm !== f.newPassword) v.confirm = 'The passwords do not match.';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await admin.changePassword({ currentPassword: f.currentPassword, newPassword: f.newPassword });
      toast('Password updated.');
      setF({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setErrors(err instanceof ApiError && err.errors ? err.errors : { currentPassword: err.message });
    } finally { setBusy(false); }
  }

  const row = (k, label, auto) => (
    <label className="block text-sm font-semibold">{label}
      <input type="password" autoComplete={auto} className="light-field mt-1" value={f[k]} onChange={set(k)} aria-invalid={!!errors[k]} />
      {errors[k] && <span role="alert" className="mt-1 block text-sm font-medium text-red-600">{errors[k]}</span>}
    </label>
  );

  return (
    <div className="max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Account</h1>
      <p className="text-slate-600">Signed in as <strong>{me.name}</strong> ({me.email}), role: {me.role}.</p>
      <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Change password</h2>
        {row('currentPassword', 'Current password', 'current-password')}
        {row('newPassword', 'New password', 'new-password')}
        {row('confirm', 'Confirm new password', 'new-password')}
        <button type="submit" disabled={busy} className="btn btn-dark">{busy ? 'Saving…' : 'Update password'}</button>
      </form>
    </div>
  );
}
```

### `client/src/pages/admin/AdminLayout.jsx`

```jsx
import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { admin as adminApi, auth } from '../../lib/api';
import { LogoMark } from '../../components/Logo';

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

export default function AdminLayout() {
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  const [checking, setChecking] = useState(Boolean(auth.get()));

  useEffect(() => {
    if (!auth.get()) return;
    adminApi.me().then((r) => setMe(r.admin)).catch(() => {}).finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    const out = () => { setMe(null); navigate('/admin/login', { replace: true }); };
    window.addEventListener('mm:signed-out', out);
    return () => window.removeEventListener('mm:signed-out', out);
  }, [navigate]);

  if (!auth.get()) return <Navigate to="/admin/login" replace />;
  if (checking) return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-paper text-slate-600" role="status">Checking your session…</div>;
  if (!me) return <Navigate to="/admin/login" replace />;

  const signOut = async () => {
    await adminApi.logout().catch(() => {});
    auth.clear();
    navigate('/admin/login', { replace: true });
  };
  const tab = ({ isActive }) => `rounded-lg px-3.5 py-2 text-sm font-semibold transition ${isActive ? 'bg-royal text-white' : 'text-slate-600 hover:bg-slate-200'}`;

  return (
    <Ctx.Provider value={{ me }}>
      <div className="fixed inset-0 z-[60] overflow-auto bg-paper text-slate-900">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3">
            <span className="flex items-center gap-2 font-extrabold text-royal"><LogoMark size={28} /> Mind Merge 2K27 admin</span>
            <nav aria-label="Admin" className="flex flex-1 flex-wrap gap-1 sm:ml-4">
              <NavLink to="/admin" end className={tab}>Overview</NavLink>
              <NavLink to="/admin/registrations" className={tab}>Registrations</NavLink>
              <NavLink to="/admin/payments" className={tab}>Payments</NavLink>
              <NavLink to="/admin/events" className={tab}>Events</NavLink>
              <NavLink to="/admin/account" className={tab}>Account</NavLink>
            </nav>
            <a href="/" className="text-sm text-slate-500 hover:text-slate-900" target="_blank" rel="noreferrer">View site</a>
            <span className="text-sm text-slate-500">{me.name} ({me.role})</span>
            <button type="button" onClick={signOut} className="btn btn-outline-dark btn-sm">Sign out</button>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6">
          <Outlet />
        </main>
      </div>
    </Ctx.Provider>
  );
}
```

### `client/src/pages/admin/EventsAdmin.jsx`

```jsx
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { admin } from '../../lib/api';
import { ApiError } from '../../lib/api';
import { useAdmin } from './AdminLayout';
import { useToast } from '../../Toast';

const blank = { name: '', category: 'UG', description: '', rulesText: '', coordText: '', order: 0, isActive: true };

const toForm = (e) => ({
  name: e.name,
  category: e.category,
  description: e.description || '',
  rulesText: (e.rules || []).join('\n'),
  coordText: (e.coordinators || []).map((c) => [c.name, c.role || '', c.phone || ''].join(' | ')).join('\n'),
  order: e.order || 0,
  isActive: e.isActive,
});

const toBody = (f) => ({
  name: f.name.trim(),
  category: f.category,
  description: f.description.trim(),
  rules: f.rulesText.split('\n').map((s) => s.trim()).filter(Boolean),
  coordinators: f.coordText.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [name, role = '', phone = ''] = l.split('|').map((s) => s.trim());
    return { name, role, phone };
  }),
  order: Number(f.order) || 0,
  isActive: f.isActive,
});

function Editor({ initial, onClose, onSaved, editing }) {
  const toast = useToast();
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function save(e) {
    e.preventDefault();
    setErr('');
    if (f.name.trim().length < 2) return setErr('Enter an event name.');
    setBusy(true);
    try {
      const body = toBody(f);
      if (editing) await admin.updateEvent(editing.id, body); else await admin.createEvent(body);
      toast(editing ? 'Event updated.' : 'Event added.');
      onSaved();
    } catch (e2) {
      setErr(e2 instanceof ApiError && e2.errors ? `${e2.message} ${Object.values(e2.errors).join(' ')}` : e2.message);
    } finally { setBusy(false); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={editing ? `Edit ${editing.name}` : 'Add event'} className="fixed inset-0 z-[70] flex items-start justify-center overflow-auto bg-slate-900/60 p-4">
      <form onSubmit={save} noValidate className="my-6 w-full max-w-2xl space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
        <h2 className="text-xl font-bold">{editing ? `Edit ${editing.name}` : 'Add event'}</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <label className="block text-sm font-semibold">Event name<input className="light-field mt-1" value={f.name} onChange={set('name')} /></label>
          <label className="block text-sm font-semibold">Open to
            <select className="light-field mt-1" value={f.category} onChange={set('category')}><option value="UG">UG students</option><option value="PG">PG students</option><option value="Common">UG and PG (common)</option></select>
          </label>
        </div>
        <label className="block text-sm font-semibold">Description <span className="font-normal text-slate-500">(shown on the website; leave empty until approved)</span>
          <textarea rows={3} className="light-field mt-1" value={f.description} onChange={set('description')} />
        </label>
        <label className="block text-sm font-semibold">Rules <span className="font-normal text-slate-500">(one rule per line)</span>
          <textarea rows={4} className="light-field mt-1" value={f.rulesText} onChange={set('rulesText')} />
        </label>
        <label className="block text-sm font-semibold">Event coordinators <span className="font-normal text-slate-500">(one per line: Name | Role | Phone)</span>
          <textarea rows={3} className="light-field mt-1 font-mono text-sm" placeholder="Ms. A. Example | Student coordinator | 98765 43210" value={f.coordText} onChange={set('coordText')} />
        </label>
        <div className="flex flex-wrap items-center gap-6">
          <label className="text-sm font-semibold">Display order<input type="number" min="0" className="light-field mt-1 !w-28" value={f.order} onChange={set('order')} /></label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={f.isActive} onChange={set('isActive')} /> Open for registration and visible on the website</label>
        </div>
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline-dark" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={busy} className="btn btn-dark">{busy ? 'Saving…' : 'Save event'}</button>
        </div>
      </form>
    </div>
  );
}

export default function EventsAdmin() {
  const { me } = useAdmin();
  const toast = useToast();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(null);
  const canEdit = me.role === 'superadmin';

  const load = useCallback(() => { setError(''); admin.events().then((r) => setEvents(r.events)).catch((e) => setError(e.message)); }, []);
  useEffect(load, [load]);

  if (error) return <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error} <button type="button" className="underline" onClick={load}>Try again</button></div>;
  if (!events) return <p role="status" className="py-10 text-slate-500">Loading events…</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Events</h1>
          <p className="text-sm text-slate-500">{canEdit ? 'Add descriptions, rules and coordinators once the organizers approve them.' : 'Only a superadmin can add or edit events.'}</p>
        </div>
        {canEdit && <button type="button" className="btn btn-dark btn-sm" onClick={() => setEditor({ initial: blank })}>Add event</button>}
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <caption className="sr-only">All events</caption>
          <thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Event</th><th className="p-3">Open to</th><th className="p-3">Registrations</th><th className="p-3">Details published</th><th className="p-3">Status</th><th className="p-3"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-t border-slate-100">
                <td className="p-3 font-semibold">{e.name}</td>
                <td className="p-3">{e.category === 'Common' ? 'UG and PG' : e.category}</td>
                <td className="p-3"><Link className="font-semibold text-royal hover:underline" to={`/admin/registrations?event=${e.id}`}>{e.registrations}</Link></td>
                <td className="p-3 text-slate-600">{e.description ? 'Description' : 'No description'}, {e.rules.length ? `${e.rules.length} rules` : 'no rules'}</td>
                <td className="p-3"><span className={`badge ${e.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{e.isActive ? 'Open' : 'Closed'}</span></td>
                <td className="p-3">
                  <div className="flex flex-wrap justify-end gap-2">
                    <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => admin.download('/admin/export', { format: 'xlsx', event: e.id }).catch((x) => toast(x.message, 'error'))}>Download list</button>
                    {canEdit && <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => setEditor({ initial: toForm(e), editing: e })}>Edit</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editor && <Editor {...editor} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); load(); }} />}
    </div>
  );
}
```

### `client/src/pages/admin/Login.jsx`

```jsx
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { admin, auth } from '../../lib/api';
import { LogoMark } from '../../components/Logo';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (auth.get()) return <Navigate to="/admin" replace />;

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    try {
      const r = await admin.login(email.trim(), password);
      auth.set(r.token);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-auto bg-gradient-to-br from-royal to-grape p-4">
      <form onSubmit={submit} noValidate className="w-full max-w-sm rounded-2xl bg-white p-7 text-slate-900 shadow-2xl">
        <div className="flex items-center gap-2 font-extrabold text-royal"><LogoMark size={30} /> Mind Merge 2K27</div>
        <h1 className="mt-4 text-2xl font-bold">Organizer sign in</h1>
        <p className="mt-1 text-sm text-slate-500">For symposium administrators only.</p>
        <label htmlFor="email" className="mt-5 block text-sm font-semibold">Email</label>
        <input id="email" type="email" autoComplete="username" className="light-field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password" className="mt-4 block text-sm font-semibold">Password</label>
        <input id="password" type="password" autoComplete="current-password" className="light-field mt-1" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
        <button type="submit" disabled={busy} className="btn btn-dark mt-6 w-full">{busy ? 'Signing in…' : 'Sign in'}</button>
        <a href="/" className="mt-4 block text-center text-sm text-slate-500 hover:text-slate-900">Back to the website</a>
      </form>
    </div>
  );
}
```

### `client/src/pages/admin/Overview.jsx`

```jsx
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { admin } from '../../lib/api';
import { inr } from '../../lib/format';
import { useToast } from '../../Toast';

function Tile({ label, value, tone = 'slate', sub }) {
  const tones = { slate: 'text-slate-900', blue: 'text-royal', green: 'text-emerald-600', amber: 'text-amber-600', red: 'text-red-600' };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-extrabold tabular-nums ${tones[tone]}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default function Overview() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { setError(''); admin.stats().then(setStats).catch((e) => setError(e.message)); }, []);
  useEffect(load, [load]);

  const dl = async (params) => {
    try { await admin.download('/admin/export', params); } catch (e) { toast(e.message, 'error'); }
  };

  if (error) return <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error} <button type="button" className="underline" onClick={load}>Try again</button></div>;
  if (!stats) return <p role="status" className="py-10 text-slate-500">Loading dashboard…</p>;
  const max = Math.max(1, ...stats.eventWise.map((e) => e.registrations));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-500">{stats.symposium.name}, {stats.symposium.date}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/payments" className="btn btn-primary btn-sm">Verify payments ({stats.payments.pending})</Link>
          <button type="button" className="btn btn-dark btn-sm" onClick={() => dl({ format: 'xlsx' })}>Export Excel</button>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => dl({ format: 'csv' })}>Export CSV</button>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => dl({ format: 'xlsx', layout: 'by-event' })}>Event-wise lists (Excel)</button>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={load}>Refresh</button>
        </div>
      </div>

      <section aria-label="Registrations">
        <h2 className="mb-3 font-semibold text-slate-700">Registrations by category &amp; participation</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Tile label="Total registrations" value={stats.totalRegistrations} tone="blue" sub={`${stats.totalStudents} students`} />
          <Tile label="UG registrations" value={stats.ugRegistrations ?? 0} tone="blue" sub={`${stats.ugStudents ?? 0} UG students`} />
          <Tile label="PG registrations" value={stats.pgRegistrations ?? 0} tone="blue" sub={`${stats.pgStudents ?? 0} PG students`} />
          <Tile label="Completed participants" value={stats.participation.completed} tone="green" />
          <Tile label="Pending participants" value={stats.participation.pending} tone="amber" sub={`${stats.participation.registered} registered, ${stats.participation.attended} attended`} />
          <Tile label="Not completed" value={stats.participation.notCompleted} />
        </div>
      </section>

      <section aria-label="Payments and certificates">
        <h2 className="mb-3 font-semibold text-slate-700">Payments and certificates</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Tile label="Pending payments" value={stats.payments.pending} tone={stats.payments.pending ? 'amber' : 'slate'} sub="Awaiting verification" />
          <Tile label="Approved payments" value={stats.payments.approved ?? stats.payments.verified} tone="green" sub={`${inr(stats.payments.verifiedAmount)} verified`} />
          <Tile label="Rejected payments" value={stats.payments.rejected} tone={stats.payments.rejected ? 'red' : 'slate'} />
          <Tile label="Certificates generated" value={stats.certificates.generated} tone="blue" />
          <Tile label="Certificates emailed" value={stats.certificates.emailed} tone="green" />
          <Tile label="Emails failed" value={stats.certificates.failed} tone={stats.certificates.failed ? 'red' : 'slate'} sub={stats.certificates.failed ? 'Open Registrations and retry' : 'None'} />
        </div>
      </section>

      <section aria-label="Event-wise registrations" className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-slate-700">Event-wise registrations</h2>
        <ul className="space-y-3">
          {stats.eventWise.map((e) => (
            <li key={e.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <Link to={`/admin/registrations?event=${e.id}`} className="font-semibold text-slate-800 hover:text-royal hover:underline">{e.name} <span className="font-normal text-slate-400">({e.category})</span></Link>
                <span className="tabular-nums text-slate-600"><strong>{e.registrations}</strong> registered, {e.completed} completed</span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-royal" style={{ width: `${(e.registrations / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
```

### `client/src/pages/admin/PaymentInspectModal.jsx`

```jsx
import { useEffect, useState } from 'react';
import { admin } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { useToast } from '../../Toast';

const statusBadge = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-700',
};

/**
 * Shared modal for inspecting student details, securely loading the payment screenshot via JWT,
 * viewing verification history, and approving or rejecting (with required reason) a pending payment.
 */
export default function PaymentInspectModal({ payment, student, registrations = [], onClose, onUpdated }) {
  const toast = useToast();
  const [imgUrl, setImgUrl] = useState('');
  const [imgLoading, setImgLoading] = useState(Boolean(payment?.id && payment?.hasScreenshot));
  const [imgError, setImgError] = useState('');
  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    if (!payment?.id || !payment?.hasScreenshot) {
      setImgLoading(false);
      return undefined;
    }
    setImgLoading(true);
    setImgError('');
    admin
      .fetchScreenshotUrl(payment.id)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setImgUrl(url);
      })
      .catch((err) => {
        if (active) setImgError(err.message || 'Could not load screenshot.');
      })
      .finally(() => {
        if (active) setImgLoading(false);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [payment?.id, payment?.hasScreenshot]);

  if (!payment) return null;

  const isPending = payment.status === 'PENDING';

  const handleApprove = async () => {
    if (!payment.id) return toast('No payment record ID found to approve.', 'error');
    if (!window.confirm(`Approve payment ${payment.paymentId || ''} (${inr(payment.amount)}) for ${student?.name || 'this student'}?`)) return;
    setBusy(true);
    try {
      const res = await admin.approvePayment(payment.id);
      toast(`Payment approved.${res.email?.sent ? ' Confirmation email sent.' : ''}`);
      onUpdated(res.payment);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!payment.id) return toast('No payment record ID found to reject.', 'error');
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      toast('Enter a clear rejection reason (at least 3 characters).', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await admin.rejectPayment(payment.id, trimmed);
      toast(`Payment rejected.${res.email?.sent ? ' Rejection email sent.' : ''}`, 'warn');
      onUpdated(res.payment);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Student & Payment Verification Details"
      className="fixed inset-0 z-[75] flex items-start justify-center overflow-auto bg-slate-900/70 p-4"
    >
      <div className="my-6 w-full max-w-4xl rounded-2xl bg-white p-6 text-slate-900 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{student?.name || 'Student'}</h2>
              <span className="badge bg-slate-100 text-slate-700">{student?.level || payment.category}</span>
              <span className={`badge ${statusBadge[payment.status] || 'bg-slate-100 text-slate-700'}`}>{payment.status}</span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {payment.paymentId ? `Payment ID: ${payment.paymentId} · ` : ''}Submitted {fmtDate(payment.submittedAt)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn btn-outline-dark btn-sm">Close</button>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <h3 className="font-bold text-slate-800">Student details</h3>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                <dt className="text-slate-500">Roll number</dt><dd className="font-mono font-semibold">{student?.rollNumber || '—'}</dd>
                <dt className="text-slate-500">Email</dt><dd>{student?.email || '—'}</dd>
                <dt className="text-slate-500">Mobile</dt><dd>{student?.mobileNumber || '—'}</dd>
                <dt className="text-slate-500">College</dt><dd>{student?.college || '—'}</dd>
                <dt className="text-slate-500">Department</dt><dd>{student?.department || '—'}</dd>
                <dt className="text-slate-500">Year of study</dt><dd>{student?.yearOfStudy || '—'}</dd>
              </dl>
              {registrations.length > 0 && (
                <div className="mt-3 border-t border-slate-200 pt-2">
                  <p className="text-xs font-semibold text-slate-500">Registration IDs</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {registrations.map((rid) => (
                      <span key={rid} className="rounded bg-white px-2 py-0.5 font-mono text-xs font-semibold border border-slate-200">{rid}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <h3 className="font-bold text-slate-800">Payment details</h3>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                <dt className="text-slate-500">Category &amp; Fee</dt><dd className="font-bold">{payment.category || student?.level} · {inr(payment.amount)}</dd>
                <dt className="text-slate-500">UTR / Transaction ID</dt><dd className="font-mono font-bold text-royal">{payment.transactionId || '—'}</dd>
                <dt className="text-slate-500">Submitted at</dt><dd>{fmtDate(payment.submittedAt)}</dd>
                {payment.verifiedAt && (
                  <>
                    <dt className="text-slate-500">{payment.status === 'REJECTED' ? 'Rejected at' : 'Approved at'}</dt>
                    <dd>{fmtDate(payment.verifiedAt)}</dd>
                  </>
                )}
                {payment.verifiedBy && (
                  <>
                    <dt className="text-slate-500">Verified by</dt>
                    <dd>{payment.verifiedBy.name} ({payment.verifiedBy.email})</dd>
                  </>
                )}
              </dl>
              {payment.status === 'REJECTED' && payment.rejectionReason && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  <strong>Rejection reason:</strong> {payment.rejectionReason}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <h3 className="font-bold text-slate-800">Verification history</h3>
              {(!payment.verificationHistory || payment.verificationHistory.length === 0) ? (
                <p className="mt-2 text-xs text-slate-500">Submitted on {fmtDate(payment.submittedAt)}.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-xs">
                  {payment.verificationHistory.map((h, i) => (
                    <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <span>
                        <strong className="uppercase">{h.action}</strong>
                        {h.byName ? ` by ${h.byName}` : ''}
                        {h.reason ? ` — "${h.reason}"` : ''}
                      </span>
                      <span className="text-slate-500">{fmtDate(h.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-bold text-slate-800">Uploaded payment screenshot</h3>
              <div className="mt-3 flex min-h-[260px] items-center justify-center rounded-xl border border-slate-200 bg-white p-2">
                {imgLoading && <p className="text-sm text-slate-500">Loading screenshot…</p>}
                {!imgLoading && imgError && <p className="text-sm text-red-600">{imgError}</p>}
                {!imgLoading && !imgError && !payment.hasScreenshot && (
                  <p className="text-sm text-slate-500">No screenshot uploaded for this record.</p>
                )}
                {!imgLoading && imgUrl && (
                  <a href={imgUrl} target="_blank" rel="noreferrer" title="Open full size">
                    <img src={imgUrl} alt="Payment proof screenshot" className="max-h-[380px] w-auto rounded-lg object-contain" />
                  </a>
                )}
              </div>
              {imgUrl && (
                <p className="mt-2 text-right text-xs text-slate-500">Click the image to open full resolution in a new tab.</p>
              )}
            </div>

            {isPending && payment.id ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-800">Admin verification action</h3>
                {!rejectMode ? (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={handleApprove} className="btn btn-sm bg-emerald-600 text-white hover:bg-emerald-700">
                      {busy ? 'Processing…' : 'Approve Payment'}
                    </button>
                    <button type="button" disabled={busy} onClick={() => setRejectMode(true)} className="btn btn-sm bg-red-600 text-white hover:bg-red-700">
                      Reject Payment
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleReject} className="space-y-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      Rejection reason (required — shown to student)
                      <textarea
                        rows={3}
                        className="light-field mt-1 text-sm"
                        placeholder="e.g. UTR not found in bank statement, or screenshot amount does not match fee."
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" disabled={busy} className="btn btn-sm bg-red-600 text-white hover:bg-red-700">
                        {busy ? 'Rejecting…' : 'Confirm Reject'}
                      </button>
                      <button type="button" disabled={busy} onClick={() => { setRejectMode(false); setReason(''); }} className="btn btn-outline-dark btn-sm">
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                {payment.status === 'APPROVED' && 'This payment has already been approved. Repeated approval is locked.'}
                {payment.status === 'REJECTED' && 'This payment has been rejected.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
```

### `client/src/pages/admin/Payments.jsx`

```jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { admin } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { useToast } from '../../Toast';
import PaymentInspectModal from './PaymentInspectModal';

const badgeTone = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-700',
};

export default function Payments() {
  const toast = useToast();
  const [filters, setFilters] = useState({ search: '', category: '', status: '' });
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inspecting, setInspecting] = useState(null);
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(filters.search), 300);
    return () => clearTimeout(t);
  }, [filters.search]);

  const queryKey = JSON.stringify({ ...filters, search: debounced });

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const r = await admin.payments({ ...JSON.parse(queryKey), page, limit: 25 });
      if (id === reqId.current) setData(r);
    } catch (e) {
      if (id === reqId.current) setError(e.message);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [queryKey, page]);

  useEffect(() => { load(); }, [load]);

  const setFilter = (k) => (e) => {
    setPage(1);
    setFilters((f) => ({ ...f, [k]: e.target.value }));
  };

  const quickApprove = async (p) => {
    if (!window.confirm(`Approve payment ${p.paymentId} (${inr(p.amount)}) for ${p.student?.name}?`)) return;
    try {
      const res = await admin.approvePayment(p.id);
      setData((d) => ({ ...d, items: d.items.map((x) => (x.id === p.id ? res.payment : x)) }));
      toast(`Payment ${p.paymentId} approved.`);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const onModalUpdated = (updated) => {
    setData((d) => ({ ...d, items: d.items.map((x) => (x.id === updated.id ? updated : x)) }));
    setInspecting(updated);
  };

  const sel = 'light-field !py-1.5 text-sm';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Payment Verification</h1>
          <p className="text-sm text-slate-500">
            {loading ? 'Loading…' : `${data.total} payment submission${data.total === 1 ? '' : 's'}`}
          </p>
        </div>
        <button type="button" className="btn btn-outline-dark btn-sm" onClick={load}>Refresh</button>
      </div>

      <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="lg:col-span-2"><span className="sr-only">Search by student, Payment ID, UTR or Registration ID</span>
          <input
            type="search"
            className={sel}
            placeholder="Search student, email, Payment ID, UTR, or Reg ID"
            value={filters.search}
            onChange={setFilter('search')}
          />
        </label>
        <label><span className="sr-only">Category</span>
          <select className={sel} value={filters.category} onChange={setFilter('category')}>
            <option value="">All categories (UG &amp; PG)</option>
            <option value="UG">UG only</option>
            <option value="PG">PG only</option>
          </select>
        </label>
        <label><span className="sr-only">Payment status</span>
          <select className={sel} value={filters.status} onChange={setFilter('status')}>
            <option value="">All statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </label>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
          {error} <button type="button" className="underline" onClick={load}>Try again</button>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[1000px] text-left text-sm">
          <caption className="sr-only">Student payment submissions</caption>
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th scope="col" className="p-3">Payment ID</th>
              <th scope="col" className="p-3">Student</th>
              <th scope="col" className="p-3">Category / Fee</th>
              <th scope="col" className="p-3">UTR / Transaction ID</th>
              <th scope="col" className="p-3">Submitted</th>
              <th scope="col" className="p-3">Status</th>
              <th scope="col" className="p-3">Reviewed</th>
              <th scope="col" className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={loading ? 'opacity-50' : ''}>
            {!loading && data.items.length === 0 && (
              <tr><td colSpan={8} className="p-10 text-center text-slate-500">No payment submissions match these filters.</td></tr>
            )}
            {data.items.map((p) => (
              <tr key={p.id} className="border-t border-slate-100 align-top">
                <td className="p-3">
                  <p className="font-mono text-xs font-bold text-slate-800">{p.paymentId}</p>
                  {p.registrationIds?.length > 0 && (
                    <p className="mt-1 font-mono text-[11px] text-slate-500">{p.registrationIds.join(', ')}</p>
                  )}
                </td>
                <td className="p-3">
                  <p className="font-semibold">{p.student?.name}</p>
                  <p className="text-xs text-slate-500">{p.student?.email}</p>
                  <p className="text-xs text-slate-500">{p.student?.mobileNumber || p.student?.rollNumber}</p>
                </td>
                <td className="p-3">
                  <span className="badge bg-slate-100 text-slate-700">{p.category}</span>
                  <p className="mt-1 font-bold">{inr(p.amount)}</p>
                </td>
                <td className="p-3">
                  <p className="font-mono text-xs font-semibold text-royal">{p.transactionId || '—'}</p>
                  <p className="mt-1 text-xs text-slate-500">{p.hasScreenshot ? 'Screenshot attached' : 'No screenshot'}</p>
                </td>
                <td className="p-3 text-xs text-slate-600">{fmtDate(p.submittedAt)}</td>
                <td className="p-3">
                  <span className={`badge ${badgeTone[p.status] || 'bg-slate-100 text-slate-700'}`}>{p.status}</span>
                  {p.status === 'REJECTED' && p.rejectionReason && (
                    <p className="mt-1 max-w-[14rem] text-xs text-red-600">{p.rejectionReason}</p>
                  )}
                </td>
                <td className="p-3 text-xs text-slate-600">
                  {p.verifiedAt ? fmtDate(p.verifiedAt) : '—'}
                  {p.verifiedBy?.name && <p className="text-slate-400">by {p.verifiedBy.name}</p>}
                </td>
                <td className="p-3 text-right">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <button type="button" onClick={() => setInspecting(p)} className="btn btn-outline-dark btn-sm !px-2.5 !py-1">
                      Inspect
                    </button>
                    {p.status === 'PENDING' && (
                      <button type="button" onClick={() => quickApprove(p)} className="btn btn-sm !px-2.5 !py-1 bg-emerald-600 text-white hover:bg-emerald-700">
                        Approve
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <button type="button" className="btn btn-outline-dark btn-sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</button>
        <span className="text-sm text-slate-500">Page {data.page || page} of {data.pages || 1}</span>
        <button type="button" className="btn btn-outline-dark btn-sm" disabled={page >= (data.pages || 1) || loading} onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>

      {inspecting && (
        <PaymentInspectModal
          payment={inspecting}
          student={inspecting.student}
          registrations={inspecting.registrationIds || []}
          onClose={() => setInspecting(null)}
          onUpdated={onModalUpdated}
        />
      )}
    </div>
  );
}
```

### `client/src/pages/admin/Registrations.jsx`

```jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { admin } from '../../lib/api';
import { fmtDate, statusLabel } from '../../lib/format';
import { useToast } from '../../Toast';
import PaymentInspectModal from './PaymentInspectModal';

const PARTICIPATION = ['registered', 'attended', 'completed', 'not_completed'];
const payTone = { pending: 'bg-amber-100 text-amber-800', verified: 'bg-emerald-100 text-emerald-800', rejected: 'bg-red-100 text-red-700' };
const payLabel = { pending: 'PENDING', verified: 'APPROVED', rejected: 'REJECTED' };
const certTone = { sent: 'bg-emerald-100 text-emerald-800', failed: 'bg-red-100 text-red-700', sending: 'bg-blue-100 text-blue-800', pending: 'bg-amber-100 text-amber-800' };
const certLabel = { sent: 'Emailed', failed: 'Email failed', sending: 'Sending', pending: 'Not emailed' };

export default function Registrations() {
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [filters, setFilters] = useState({ search: '', college: '', level: '', event: sp.get('event') || '', status: '', payment: '', certificate: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [colleges, setColleges] = useState([]);
  const [events, setEvents] = useState([]);
  const [busy, setBusy] = useState({});
  const [selected, setSelected] = useState(new Set());
  const [bulkStatus, setBulkStatus] = useState('attended');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [inspectRow, setInspectRow] = useState(null);
  const [debounced, setDebounced] = useState(filters.search);
  const reqId = useRef(0);

  useEffect(() => {
    admin.colleges().then((r) => setColleges(r.colleges)).catch(() => {});
    admin.events().then((r) => setEvents(r.events)).catch(() => {});
  }, []);
  useEffect(() => { const t = setTimeout(() => setDebounced(filters.search), 350); return () => clearTimeout(t); }, [filters.search]);

  const params = { ...filters, search: debounced };
  const key = JSON.stringify(params);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const r = await admin.registrations({ ...JSON.parse(key), page, limit: 25 });
      if (id === reqId.current) { setData(r); setSelected(new Set()); }
    } catch (e) {
      if (id === reqId.current) setError(e.message);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [key, page]);
  useEffect(() => { load(); }, [load]);

  const setFilter = (k) => (e) => { setPage(1); setFilters((f) => ({ ...f, [k]: e.target.value })); if (k === 'event') setSp(e.target.value ? { event: e.target.value } : {}); };
  const clear = () => { setPage(1); setFilters({ search: '', college: '', level: '', event: '', status: '', payment: '', certificate: '' }); setSp({}); };
  const hasFilters = Object.values(filters).some(Boolean);

  const replaceRow = (reg) => setData((d) => ({ ...d, items: d.items.map((r) => (r.id === reg.id ? reg : r)) }));
  const withBusy = async (id, fn) => {
    setBusy((b) => ({ ...b, [id]: true }));
    try { await fn(); } catch (e) { toast(e.message, 'error'); } finally { setBusy((b) => ({ ...b, [id]: false })); }
  };

  const changeStatus = (row, status) => {
    if (status === row.participation) return;
    if (status === 'completed' && !window.confirm(`Mark ${row.student.name} as Completed for ${row.event.name}?\n\nA certificate will be generated and emailed to ${row.student.email}.`)) return;
    return withBusy(row.id, async () => {
      const r = await admin.setStatus(row.id, status);
      replaceRow(r.registration);
      if (r.certificate) {
        if (r.certificate.sent) toast(`Marked Completed. Certificate emailed to ${row.student.email}.`);
        else if (r.certificate.error) toast(`Marked Completed, but the email failed: ${r.certificate.error}. Use Retry.`, 'warn');
        else toast('Marked Completed. Certificate was already emailed earlier.');
      } else toast(`Marked ${statusLabel(status)}.`);
    });
  };

  const onPaymentUpdated = (updatedPayment) => {
    const legacy = updatedPayment.status === 'APPROVED' ? 'verified' : updatedPayment.status === 'REJECTED' ? 'rejected' : 'pending';
    setData((d) => ({
      ...d,
      items: d.items.map((r) =>
        r.student.id === updatedPayment.student?.id
          ? {
              ...r,
              student: {
                ...r.student,
                payment: { ...r.student.payment, status: legacy, rejectionReason: updatedPayment.rejectionReason, verifiedAt: updatedPayment.verifiedAt },
              },
              paymentRecord: updatedPayment,
            }
          : r
      ),
    }));
    setInspectRow((prev) => (prev ? { ...prev, paymentRecord: updatedPayment } : null));
  };

  const issue = (row) =>
    withBusy(row.id, async () => {
      const r = await admin.issueCertificate(row.id);
      replaceRow(r.registration);
      if (r.sent) toast(`Certificate emailed to ${row.student.email}.`);
      else if (r.alreadySent) toast('This certificate was already emailed. Use Resend to send it again.', 'warn');
      else toast(`Certificate saved but the email failed: ${r.error}`, 'error');
    });

  const resend = (row) => {
    if (row.certificate.emailStatus === 'sent' && !window.confirm(`Send this certificate to ${row.student.email} again?`)) return;
    return withBusy(row.id, async () => {
      const r = await admin.resendCertificate(row.certificate.id);
      replaceRow(r.registration);
      if (r.sent) toast('Certificate emailed.');
      else toast(`Email failed: ${r.error}`, 'error');
    });
  };

  const download = (row) => withBusy(row.id, () => admin.download(`/admin/certificates/${row.certificate.id}/download`));

  const toggleAll = (on) => setSelected(on ? new Set(data.items.map((r) => r.id)) : new Set());
  const applyBulk = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    if (bulkStatus === 'completed' && !window.confirm(`Mark ${ids.length} registration(s) as Completed?\n\nCertificates will be generated and emailed to each student.`)) return;
    setBulkBusy(true);
    try {
      const r = await admin.bulkStatus(ids, bulkStatus);
      toast(`${r.updated} updated${bulkStatus === 'completed' ? `, ${r.emailed} certificate(s) emailed${r.emailFailures ? `, ${r.emailFailures} email(s) failed` : ''}` : ''}${r.failed ? `, ${r.failed} failed` : ''}.`, r.failed || r.emailFailures ? 'warn' : 'success');
      await load();
    } catch (e) { toast(e.message, 'error'); } finally { setBulkBusy(false); }
  };

  const exportFile = async (format, layout) => {
    try { await admin.download('/admin/export', { ...params, format, layout }); } catch (e) { toast(e.message, 'error'); }
  };

  const sel = 'light-field !py-1.5 text-sm';
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Registrations</h1>
          <p className="text-sm text-slate-500" aria-live="polite">{loading ? 'Loading…' : `${data.total} registration${data.total === 1 ? '' : 's'}`}{hasFilters ? ' match your filters' : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-dark btn-sm" onClick={() => exportFile('xlsx')}>Export Excel</button>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => exportFile('csv')}>Export CSV</button>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => exportFile('xlsx', 'by-event')}>Event-wise lists</button>
        </div>
      </div>

      <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <label className="sm:col-span-2 xl:col-span-2"><span className="sr-only">Search by name, roll number, email or mobile</span>
          <input type="search" className={sel} placeholder="Search name, roll, email, mobile" value={filters.search} onChange={setFilter('search')} />
        </label>
        <label><span className="sr-only">UG / PG category</span>
          <select className={sel} value={filters.level} onChange={setFilter('level')}>
            <option value="">All categories (UG/PG)</option>
            <option value="UG">UG only</option>
            <option value="PG">PG only</option>
          </select>
        </label>
        <label><span className="sr-only">College</span>
          <select className={sel} value={filters.college} onChange={setFilter('college')}><option value="">All colleges</option>{colleges.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <label><span className="sr-only">Event</span>
          <select className={sel} value={filters.event} onChange={setFilter('event')}><option value="">All events</option>{events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
        </label>
        <label><span className="sr-only">Participation</span>
          <select className={sel} value={filters.status} onChange={setFilter('status')}><option value="">Any participation</option>{PARTICIPATION.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select>
        </label>
        <label><span className="sr-only">Payment</span>
          <select className={sel} value={filters.payment} onChange={setFilter('payment')}><option value="">Any payment</option><option value="pending">Pending</option><option value="verified">Approved</option><option value="rejected">Rejected</option></select>
        </label>
        <label><span className="sr-only">Certificate</span>
          <select className={sel} value={filters.certificate} onChange={setFilter('certificate')}><option value="">Any certificate</option><option value="none">No certificate yet</option><option value="sent">Emailed</option><option value="failed">Email failed</option><option value="pending">Generated, not emailed</option></select>
        </label>
        {hasFilters && <button type="button" onClick={clear} className="text-left text-sm font-semibold text-royal hover:underline">Clear filters</button>}
      </div>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-royal p-3 text-white">
          <span className="font-semibold">{selected.size} selected</span>
          <label className="flex items-center gap-2 text-sm">Mark as
            <select className="rounded-lg bg-white px-2 py-1 text-slate-900" value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)}>
              {PARTICIPATION.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
            </select>
          </label>
          <button type="button" disabled={bulkBusy} onClick={applyBulk} className="btn btn-primary btn-sm">{bulkBusy ? 'Applying…' : 'Apply'}</button>
          <button type="button" onClick={() => setSelected(new Set())} className="text-sm underline">Clear selection</button>
        </div>
      )}

      {error && <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error} <button type="button" className="underline" onClick={load}>Try again</button></div>}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[1180px] text-left text-sm">
          <caption className="sr-only">Student registrations</caption>
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="w-10 p-3"><input type="checkbox" aria-label="Select all on this page" checked={data.items.length > 0 && selected.size === data.items.length} onChange={(e) => toggleAll(e.target.checked)} /></th>
              <th scope="col" className="p-3">Student</th>
              <th scope="col" className="p-3">College &amp; Dept</th>
              <th scope="col" className="p-3">Event</th>
              <th scope="col" className="p-3">Registered</th>
              <th scope="col" className="p-3">Payment &amp; Verification</th>
              <th scope="col" className="p-3">Participation</th>
              <th scope="col" className="p-3">Certificate</th>
            </tr>
          </thead>
          <tbody className={loading ? 'opacity-50' : ''}>
            {!loading && data.items.length === 0 && (
              <tr><td colSpan={8} className="p-10 text-center text-slate-500">{hasFilters ? 'No registrations match these filters.' : 'No registrations yet. They will appear here as students sign up.'}</td></tr>
            )}
            {data.items.map((r) => {
              const c = r.certificate;
              const b = busy[r.id];
              const pRec = r.paymentRecord;
              return (
                <tr key={r.id} className="border-t border-slate-100 align-top">
                  <td className="p-3"><input type="checkbox" aria-label={`Select ${r.student.name}`} checked={selected.has(r.id)} onChange={(e) => setSelected((s) => { const n = new Set(s); e.target.checked ? n.add(r.id) : n.delete(r.id); return n; })} /></td>
                  <td className="p-3">
                    <p className="font-semibold">{r.student.name} <span className="badge bg-slate-100 text-slate-600">{r.student.level}</span></p>
                    <p className="font-mono text-xs text-slate-500">{r.student.rollNumber}</p>
                    {r.student.mobileNumber && <p className="text-xs text-slate-600">{r.student.mobileNumber}</p>}
                    <a href={`mailto:${r.student.email}`} className="text-xs text-royal hover:underline">{r.student.email}</a>
                  </td>
                  <td className="max-w-[14rem] p-3">
                    <p>{r.student.college}</p>
                    {(r.student.department || r.student.yearOfStudy) && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {r.student.department}{r.student.yearOfStudy ? ` · ${r.student.yearOfStudy}` : ''}
                      </p>
                    )}
                  </td>
                  <td className="p-3"><p className="font-medium">{r.event.name}</p><p className="font-mono text-xs text-slate-500">{r.registrationId}</p></td>
                  <td className="p-3 text-xs text-slate-600">{fmtDate(r.registeredAt)}</td>
                  <td className="p-3">
                    <span className={`badge ${payTone[r.student.payment.status]}`}>{payLabel[r.student.payment.status] || 'PENDING'}</span>
                    <p className="mt-1 text-xs text-slate-600">
                      ₹{r.student.payment.amount}{r.student.payment.transactionRef ? ` · ${r.student.payment.transactionRef}` : ''}
                    </p>
                    {pRec?.verifiedAt && (
                      <p className="text-[11px] text-slate-500">Reviewed {fmtDate(pRec.verifiedAt)}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => setInspectRow(r)}
                      className="mt-1.5 btn btn-outline-dark btn-sm !px-2.5 !py-1 text-xs"
                    >
                      View details &amp; screenshot
                    </button>
                  </td>
                  <td className="p-3">
                    <select aria-label={`Participation status for ${r.student.name}, ${r.event.name}`} disabled={b} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5" value={r.participation} onChange={(e) => changeStatus(r, e.target.value)}>
                      {PARTICIPATION.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                    </select>
                    {b && <span role="status" className="ml-2 text-xs text-slate-500">Saving…</span>}
                  </td>
                  <td className="p-3">
                    {!c && r.participation !== 'completed' && <span className="text-slate-400">Available after Completed</span>}
                    {!c && r.participation === 'completed' && <button type="button" disabled={b} onClick={() => issue(r)} className="btn btn-dark btn-sm">Generate and send</button>}
                    {c && (
                      <div className="space-y-1.5">
                        <span className={`badge ${certTone[c.emailStatus]}`}>{certLabel[c.emailStatus]}</span>
                        <p className="font-mono text-xs text-slate-500">{c.certificateId}</p>
                        {c.emailedAt && <p className="text-xs text-slate-500">Sent {fmtDate(c.emailedAt)}{c.resendCount ? ` (resent ${c.resendCount}×)` : ''}</p>}
                        {c.emailStatus === 'failed' && c.lastError && <p className="max-w-[16rem] text-xs text-red-600">{c.lastError}</p>}
                        {r.participation !== 'completed' ? (
                          <p className="text-xs text-amber-700">Status changed from Completed. Set it back to Completed to download or resend.</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            <button type="button" disabled={b} onClick={() => download(r)} className="btn btn-outline-dark btn-sm !px-2.5 !py-1">Download PDF</button>
                            <button type="button" disabled={b || c.emailStatus === 'sending'} onClick={() => resend(r)} className="btn btn-outline-dark btn-sm !px-2.5 !py-1">{c.emailStatus === 'failed' ? 'Retry email' : c.emailStatus === 'pending' ? 'Send email' : 'Resend'}</button>
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <button type="button" className="btn btn-outline-dark btn-sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</button>
        <span className="text-sm text-slate-500">Page {data.page || page} of {data.pages || 1}</span>
        <button type="button" className="btn btn-outline-dark btn-sm" disabled={page >= (data.pages || 1) || loading} onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>

      {inspectRow && (
        <PaymentInspectModal
          payment={inspectRow.paymentRecord}
          student={inspectRow.student}
          registrations={[inspectRow.registrationId]}
          onClose={() => setInspectRow(null)}
          onUpdated={onPaymentUpdated}
        />
      )}
    </div>
  );
}
```

### `client/src/pages/Contact.jsx`

```jsx
import { useData } from '../DataContext';
import { PageShell, Spinner, ErrorBox } from '../components/ui';

const tel = (p) => `tel:+91${p.replace(/\s/g, '')}`;

function Person({ p }) {
  return (
    <li className="rounded-xl bg-white/10 p-4">
      <p className="font-semibold">{p.name}</p>
      <p className="text-sm text-white/65">{p.role}</p>
      {p.phone && <a href={tel(p.phone)} className="mt-1 inline-block text-lg font-medium text-sky hover:underline">{p.phone}</a>}
    </li>
  );
}

export default function Contact() {
  const { config, loading, error, reload } = useData();
  if (loading) return <Spinner />;
  if (error || !config) return <ErrorBox message={error} onRetry={reload} />;
  const { contacts } = config;

  return (
    <PageShell>
      <h1 className="text-4xl font-extrabold sm:text-5xl">Contact us</h1>
      <p className="mt-3 max-w-xl text-white/80">Call the student coordinators for registration help, or the convenors for anything about the events.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-xl font-bold">Student coordinators</h2>
          <ul className="grid gap-3 sm:grid-cols-2">{contacts.studentCoordinators.map((p) => <Person key={p.name} p={p} />)}</ul>
        </section>
        <section>
          <h2 className="mb-3 text-xl font-bold">Convenors</h2>
          <ul className="grid gap-3 sm:grid-cols-2">{contacts.convenors.map((p) => <Person key={p.name} p={p} />)}</ul>
          <h2 className="mb-3 mt-8 text-xl font-bold">Head and Principal</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            <Person p={contacts.head} />
            <Person p={contacts.principal} />
          </ul>
        </section>
      </div>

      <section className="mt-10 rounded-2xl bg-paper p-6 text-night">
        <h2 className="text-xl font-bold text-royal">Find us</h2>
        <p className="mt-2 font-semibold">{config.venue}</p>
        <p>{config.college.name}, {config.college.place}</p>
        <a href={config.college.website} target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-royal underline-offset-4 hover:underline">{config.college.websiteLabel}</a>
      </section>
    </PageShell>
  );
}
```

### `client/src/pages/EventDetail.jsx`

```jsx
import { Link, useParams } from 'react-router-dom';
import { useData } from '../DataContext';
import { PageShell, Spinner, ErrorBox } from '../components/ui';
import { accent } from '../components/EventCard';
import { categoryLabel, inr } from '../lib/format';

export default function EventDetail() {
  const { slug } = useParams();
  const { events, config, loading, error, reload } = useData();
  if (loading) return <Spinner />;
  if (error || !config) return <ErrorBox message={error} onRetry={reload} />;
  const event = events.find((e) => e.slug === slug);

  if (!event) {
    return (
      <PageShell>
        <h1 className="text-3xl font-bold">We couldn't find that event</h1>
        <p className="mt-2 text-white/75">It may have been renamed or closed for registration.</p>
        <Link to="/events" className="btn btn-primary mt-6">See all events</Link>
      </PageShell>
    );
  }

  const fees = event.category === 'Common' ? [['UG students', config.fees.online.UG], ['PG students', config.fees.online.PG]] : [[`${event.category} students`, config.fees.online[event.category]]];
  const contacts = event.coordinators.length ? event.coordinators : [...config.contacts.convenors, ...config.contacts.studentCoordinators.slice(0, 2)];

  return (
    <PageShell>
      <Link to="/events" className="text-sm text-white/70 hover:text-white">← All events</Link>
      <span className={`badge ml-3 ${accent[event.category].pill}`}>{categoryLabel(event.category)}</span>
      <h1 className="mt-3 max-w-3xl text-4xl font-extrabold leading-tight sm:text-5xl">{event.name}</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-white/15 bg-white/10 p-6">
            <h2 className="text-xl font-bold">About this event</h2>
            <p className="mt-2 whitespace-pre-line text-white/80">
              {event.description || 'The organizers will share the description for this event soon. Registration is already open.'}
            </p>
          </section>
          <section className="rounded-2xl border border-white/15 bg-white/10 p-6">
            <h2 className="text-xl font-bold">Rules</h2>
            {event.rules.length ? (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-white/80">{event.rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
            ) : (
              <p className="mt-2 text-white/80">The rules for this event are not published yet. The organizers will announce them before the event.</p>
            )}
          </section>
          <section className="rounded-2xl border border-white/15 bg-white/10 p-6">
            <h2 className="text-xl font-bold">{event.coordinators.length ? 'Event coordinators' : 'Who to ask'}</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {contacts.map((c) => (
                <li key={c.name} className="rounded-xl bg-white/10 p-3">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-white/65">{c.role}</p>
                  {c.phone && <a className="text-sky hover:underline" href={`tel:${c.phone.replace(/\s/g, '')}`}>{c.phone}</a>}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="h-fit rounded-2xl bg-paper p-6 text-night lg:sticky lg:top-24">
          <h2 className="text-xl font-bold text-royal">Join this event</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div><dt className="text-slate-500">Date</dt><dd className="font-semibold">{config.dateLabel}</dd></div>
            <div><dt className="text-slate-500">Venue</dt><dd className="font-semibold">{config.venue}</dd></div>
            <div><dt className="text-slate-500">Online registration fee</dt>
              {fees.map(([who, amt]) => <dd key={who} className="font-semibold">{inr(amt)} <span className="font-normal text-slate-500">for {who}</span></dd>)}
            </div>
          </dl>
          <Link to={`/register?event=${event.slug}`} className="btn btn-primary mt-6 w-full">Register for {event.name.length > 22 ? 'this event' : event.name}</Link>
        </aside>
      </div>
    </PageShell>
  );
}
```

### `client/src/pages/Events.jsx`

```jsx
import { useState } from 'react';
import { useData } from '../DataContext';
import EventCard from '../components/EventCard';
import { PageShell, Spinner, ErrorBox } from '../components/ui';

const filters = [['all', 'All events'], ['UG', 'UG'], ['PG', 'PG'], ['Common', 'Common']];

export default function Events() {
  const { events, loading, error, reload } = useData();
  const [filter, setFilter] = useState('all');
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const shown = events.filter((e) => filter === 'all' || e.category === filter);

  return (
    <PageShell>
      <h1 className="text-4xl font-extrabold sm:text-5xl">Events</h1>
      <p className="mt-3 max-w-xl text-white/80">UG students can join UG and common events. PG students can join PG and common events.</p>

      <div role="group" aria-label="Filter events" className="mt-6 flex flex-wrap gap-2">
        {filters.map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => setFilter(k)}
            className={`rounded-full px-5 py-2 font-medium transition ${filter === k ? 'bg-white text-night' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 text-white/70">No events in this group yet.</p>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => <EventCard key={e.id} event={e} />)}
        </div>
      )}
    </PageShell>
  );
}
```

### `client/src/pages/Home.jsx`

```jsx
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useData } from '../DataContext';
import Countdown from '../components/Countdown';
import { accent } from '../components/EventCard';
import { Spinner, ErrorBox } from '../components/ui';
import { inr } from '../lib/format';

const ease = [0.22, 1, 0.36, 1];

export default function Home() {
  const { config, events, loading, error, reload } = useData();
  if (loading) return <Spinner />;
  if (error || !config) return <ErrorBox message={error} onRetry={reload} />;

  const tracks = [
    ['UG', 'UG events', 'for undergraduate students'],
    ['PG', 'PG events', 'for postgraduate students'],
    ['Common', 'Common events', 'open to both'],
  ];

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-10 pt-8 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:pt-14">
        <div>
          <div className="flex items-center gap-4 sm:gap-5">
            <img src="/nec-logo.png" alt="Nandha Engineering College logo" width="111" height="72" className="h-14 w-auto shrink-0 sm:h-[4.5rem]" />
            <div>
              <p className="text-2xl font-extrabold leading-tight text-white sm:text-3xl">{config.college.name}</p>
              <p className="mt-1 text-lg font-bold text-white/90 sm:text-xl">{config.department.name}, {config.college.place}</p>
            </div>
          </div>

          <h1 aria-label="Mind Merge 2K27" className="mt-4 select-none">
            <motion.img
              src="/logo.png"
              alt=""
              width="1000"
              height="795"
              fetchpriority="high"
              initial={{ opacity: 0, scale: 0.85, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.9, ease }}
              className="h-auto w-[min(88vw,480px)] drop-shadow-[0_12px_40px_rgba(247,147,30,0.35)]"
            />
          </h1>

          <p className="mt-6 text-xl font-medium text-sky sm:text-2xl">{config.subtitle}</p>
          <p className="text-white/75">{config.audience}</p>
          <p className="mt-4 whitespace-pre-line font-mono text-base text-white/90">
            Think Together{'\n'}Lead Tomorrow – 2027
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn btn-primary text-lg">Register now</Link>
            <Link to="/events" className="btn btn-ghost text-lg">Explore events</Link>
          </div>
        </div>

        {/* Ticket */}
        <motion.aside
          initial={{ opacity: 0, y: 30, rotate: 2 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ delay: 0.5, duration: 0.7, ease }}
          aria-label="Event details"
          className="relative mx-auto w-full max-w-md text-night shadow-ticket"
        >
          <div className="rounded-t-3xl bg-paper p-6 pb-5">
            <p className="text-sm font-semibold text-royal">{config.dateLabel.split(',')[0]}</p>
            <p className="text-7xl font-extrabold leading-none text-royal">21<span className="ml-2 text-3xl text-flame">Jan 2027</span></p>
            <dl className="mt-5 space-y-3">
              <div>
                <dt className="text-sm text-slate-500">Venue</dt>
                <dd className="text-lg font-semibold">{config.venue}</dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500">Registration opens</dt>
                <dd className="text-lg font-semibold">{config.registrationTime}</dd>
              </div>
            </dl>
          </div>
          <div className="relative h-0 border-t-2 border-dashed border-slate-300 bg-paper" aria-hidden="true">
            <span className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-[#2f34a0]" />
            <span className="absolute -right-4 -top-4 h-8 w-8 rounded-full bg-[#2f34a0]" />
          </div>
          <div className="rounded-b-3xl bg-paper p-6 pt-5">
            <p className="mb-2 text-sm font-semibold text-slate-600">Starts in</p>
            <Countdown target={config.startsAt} />
          </div>
        </motion.aside>
      </section>

      {/* Tracks */}
      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <h2 className="text-3xl font-bold sm:text-4xl">Nine events, three tracks</h2>
        <p className="mt-2 max-w-xl text-white/75">Pick events from your own track or the common one. You can register for more than one.</p>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {tracks.map(([cat, title, sub]) => (
            <div key={cat} className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm">
              <div className={`h-1.5 w-14 rounded-full ${accent[cat].bar}`} />
              <h3 className="mt-4 text-xl font-bold">{title}</h3>
              <p className="text-sm text-white/65">{sub}</p>
              <ul className="mt-4 space-y-2">
                {events.filter((e) => e.category === cat).map((e) => (
                  <li key={e.id}>
                    <Link to={`/events/${e.slug}`} className="block rounded-lg px-3 py-2 text-white/90 transition hover:bg-white/10 hover:text-white">{e.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Fees */}
      <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
        <div className="grid gap-8 rounded-3xl bg-paper p-6 text-night sm:p-10 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 className="text-3xl font-bold text-royal">Register online, pay less</h2>
            <p className="mt-3 text-slate-600">
              Online registration is {inr(config.fees.onSpot.UG - config.fees.online.UG)} cheaper than registering at the venue.
            </p>
            <p className="mt-6 font-semibold">{config.perks.join(', ')} will be provided.</p>
            <p className="mt-1 font-semibold text-flame-600">Participate and win {config.prizes.toLowerCase()}.</p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left">
              <caption className="sr-only">Registration fees</caption>
              <thead className="bg-royal text-white">
                <tr><th className="p-4 font-semibold">Registration</th><th className="p-4 font-semibold">UG students</th><th className="p-4 font-semibold">PG students</th></tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-200">
                  <th scope="row" className="p-4 font-semibold">Online</th>
                  <td className="p-4 text-2xl font-extrabold text-royal">{inr(config.fees.online.UG)}</td>
                  <td className="p-4 text-2xl font-extrabold text-royal">{inr(config.fees.online.PG)}</td>
                </tr>
                <tr>
                  <th scope="row" className="p-4 font-semibold text-slate-600">On-spot</th>
                  <td className="p-4 text-xl font-bold text-slate-600">{inr(config.fees.onSpot.UG)}</td>
                  <td className="p-4 text-xl font-bold text-slate-600">{inr(config.fees.onSpot.PG)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-4 text-center sm:px-6">
        <h2 className="text-3xl font-bold sm:text-4xl">Your seat is one form away</h2>
        <p className="mx-auto mt-2 max-w-md text-white/75">Registration takes about two minutes. Your confirmation arrives by email.</p>
        <Link to="/register" className="btn btn-primary mt-6 text-lg">Register now</Link>
      </section>
    </>
  );
}
```

### `client/src/pages/PaymentStatus.jsx`

```jsx
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { fmtDate, inr } from '../lib/format';
import { PageShell } from '../components/ui';

const statusMeta = {
  PENDING: {
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
    box: 'border-amber-300 bg-amber-50 text-amber-950',
    title: 'Awaiting Verification',
  },
  APPROVED: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    box: 'border-emerald-300 bg-emerald-50 text-emerald-950',
    title: 'Payment Verified',
  },
  REJECTED: {
    badge: 'bg-red-100 text-red-800 border-red-300',
    box: 'border-red-300 bg-red-50 text-red-950',
    title: 'Verification Rejected',
  },
};

export default function PaymentStatus() {
  const [params] = useSearchParams();
  const [registrationId, setRegistrationId] = useState(() => params.get('registrationId') || '');
  const [email, setEmail] = useState(() => params.get('email') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function lookup(regIdVal, emailVal) {
    setError('');
    const rid = regIdVal.trim().toUpperCase();
    const em = emailVal.trim().toLowerCase();
    if (!/^MM27-[A-Z0-9]{8}$/.test(rid)) {
      setError('Enter a valid Registration ID (for example, MM27-7K3Q9XZA).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) {
      setError('Enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      const data = await api.paymentStatus({ registrationId: rid, email: em });
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const rid = params.get('registrationId');
    const em = params.get('email');
    if (rid && em) {
      lookup(rid, em);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = (e) => {
    e.preventDefault();
    lookup(registrationId, email);
  };

  const meta = result ? statusMeta[result.payment.status] || statusMeta.PENDING : null;

  return (
    <PageShell>
      <div className="mx-auto max-w-2xl">
        <h1 className="text-4xl font-extrabold sm:text-5xl">Payment Verification Status</h1>
        <p className="mt-3 text-white/80">
          Enter your Registration ID and the email address used during registration to check your payment verification status.
        </p>

        <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4 rounded-2xl border border-white/15 bg-white/10 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="registrationId" className="mb-1.5 block text-sm font-semibold">Registration ID</label>
              <input
                id="registrationId"
                name="registrationId"
                className="field font-mono uppercase"
                placeholder="MM27-XXXXXXXX"
                value={registrationId}
                onChange={(e) => setRegistrationId(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="statusEmail" className="mb-1.5 block text-sm font-semibold">Registered Email</label>
              <input
                id="statusEmail"
                name="email"
                type="email"
                className="field"
                placeholder="name@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-red-300/40 bg-red-500/20 p-3 text-sm font-medium text-red-100">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary">
            {loading ? 'Checking status…' : 'Check Payment Status'}
          </button>
        </form>

        {result && meta && (
          <div className="mt-8 rounded-3xl bg-paper p-6 text-night shadow-ticket">
            <div className={`rounded-2xl border p-5 ${meta.box}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold uppercase tracking-wide">{meta.title}</span>
                <span className={`rounded-full border px-3 py-0.5 text-xs font-extrabold ${meta.badge}`}>
                  {result.payment.status}
                </span>
              </div>
              <p className="mt-2 text-lg font-bold">{result.payment.statusMessage}</p>
              {result.payment.status === 'REJECTED' && result.payment.rejectionReason && (
                <div className="mt-3 rounded-xl bg-white/80 p-3 text-sm">
                  <span className="font-bold">Reason provided by admin: </span>
                  <span>{result.payment.rejectionReason}</span>
                </div>
              )}
            </div>

            <div className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm sm:grid-cols-2">
              <div>
                <p className="text-slate-500">Student</p>
                <p className="font-bold text-slate-900">{result.student.name} ({result.student.level})</p>
                <p className="font-mono text-xs text-slate-600">{result.student.rollNumber}</p>
                <p className="text-slate-600">{result.student.college}</p>
                {result.student.department && (
                  <p className="text-slate-600">{result.student.department}{result.student.yearOfStudy ? ` · ${result.student.yearOfStudy}` : ''}</p>
                )}
              </div>
              <div className="space-y-1">
                <p className="text-slate-500">Payment Details</p>
                {result.payment.paymentId && <p><strong>Payment ID:</strong> <span className="font-mono">{result.payment.paymentId}</span></p>}
                <p><strong>Amount:</strong> {inr(result.payment.amount)}</p>
                <p><strong>UTR / Transaction ID:</strong> <span className="font-mono">{result.payment.transactionId || '—'}</span></p>
                <p><strong>Submitted:</strong> {fmtDate(result.payment.submittedAt)}</p>
                {result.payment.verifiedAt && <p><strong>Reviewed:</strong> {fmtDate(result.payment.verifiedAt)}</p>}
              </div>
            </div>

            <div className="mt-5">
              <h2 className="text-sm font-bold text-slate-700">Registered Events</h2>
              <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white text-sm">
                {result.registrations.map((r) => (
                  <li key={r.registrationId} className="flex flex-wrap items-center justify-between gap-2 p-3">
                    <span className="font-semibold">{r.eventName}</span>
                    <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold">{r.registrationId}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/contact" className="btn btn-outline-dark btn-sm">Need help? Contact coordinators</Link>
              <Link to="/events" className="btn btn-dark btn-sm">Browse events</Link>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
```

### `client/src/pages/Register.jsx`

```jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { useData } from '../DataContext';
import { api, ApiError } from '../lib/api';
import { validateRegistration, validateScreenshotFile } from '../lib/validate';
import { useToast } from '../Toast';
import { PageShell, Spinner, ErrorBox } from '../components/ui';
import { accent } from '../components/EventCard';
import { categoryLabel, inr } from '../lib/format';

const empty = {
  name: '',
  rollNumber: '',
  mobileNumber: '',
  college: '',
  department: '',
  yearOfStudy: '',
  email: '',
  level: '',
  events: [],
  transactionRef: '',
  website: '',
};

const YEAR_OPTIONS = {
  UG: ['1st Year', '2nd Year', '3rd Year', '4th Year'],
  PG: ['1st Year', '2nd Year'],
};

function Field({ id, label, error, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-white/60">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-medium text-red-200">{error}</p>}
    </div>
  );
}

export default function Register() {
  const { config, events, loading, error, reload } = useData();
  const toast = useToast();
  const [params] = useSearchParams();
  const [form, setForm] = useState(empty);
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [qrLoadError, setQrLoadError] = useState({ UG: false, PG: false });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [done, setDone] = useState(null);
  const preselected = useRef(false);
  const errorRef = useRef(null);
  const fileInputRef = useRef(null);

  // Arriving from an event page: preselect that event (and the level, if the event is UG or PG only).
  useEffect(() => {
    if (preselected.current || !events.length) return;
    const ev = events.find((e) => e.slug === params.get('event'));
    preselected.current = true;
    if (ev) setForm((f) => ({ ...f, events: [ev.slug], level: ev.category === 'Common' ? f.level : ev.category }));
  }, [events, params]);

  useEffect(() => {
    if (!screenshotFile) {
      setScreenshotPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(screenshotFile);
    setScreenshotPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshotFile]);

  const paymentEnabled = Boolean(config?.payment?.enabled);
  const maxUploadMb = config?.payment?.maxUploadMb || 5;

  const set = (k) => (e) => {
    const v = e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    if (touched[k] || errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const blur = (k) => () => {
    setTouched((t) => ({ ...t, [k]: true }));
    const all = validateRegistration(form, { paymentEnabled, maxUploadMb, screenshotFile });
    setErrors((x) => ({ ...x, [k]: all[k] }));
  };

  const eligible = (e) => form.level && (e.category === 'Common' || e.category === form.level);
  const chooseLevel = (level) => {
    setForm((f) => ({
      ...f,
      level,
      yearOfStudy: YEAR_OPTIONS[level].includes(f.yearOfStudy) ? f.yearOfStudy : '',
      events: f.events.filter((s) => {
        const ev = events.find((x) => x.slug === s);
        return ev && (ev.category === 'Common' || ev.category === level);
      }),
    }));
    setErrors((x) => ({ ...x, level: undefined }));
  };

  const toggle = (slug) => {
    setForm((f) => ({ ...f, events: f.events.includes(slug) ? f.events.filter((s) => s !== slug) : [...f.events, slug] }));
    setErrors((x) => ({ ...x, events: undefined }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setScreenshotFile(null);
      return;
    }
    const err = validateScreenshotFile(file, maxUploadMb);
    if (err) {
      setScreenshotFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setErrors((x) => ({ ...x, screenshot: err }));
      toast(err, 'error');
      return;
    }
    setScreenshotFile(file);
    setErrors((x) => ({ ...x, screenshot: undefined }));
  };

  const clearFile = () => {
    setScreenshotFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const fee = form.level && config ? config.fees.online[form.level] : null;
  const qrImageSrc = form.level && config?.payment?.qrImages ? config.payment.qrImages[form.level] : null;
  const upiLink = useMemo(() => {
    if (!paymentEnabled || !fee || !config?.payment?.upiId) return null;
    const q = new URLSearchParams({ pa: config.payment.upiId, pn: config.payment.payeeName, am: String(fee), cu: 'INR', tn: `Mind Merge 2K27 ${form.level}` });
    return `upi://pay?${q.toString()}`;
  }, [paymentEnabled, fee, config, form.level]);

  if (loading) return <Spinner />;
  if (error || !config) return <ErrorBox message={error} onRetry={reload} />;

  async function onSubmit(e) {
    e.preventDefault();
    setFormError('');
    const v = validateRegistration(form, { paymentEnabled, maxUploadMb, screenshotFile });
    setErrors(v);
    setTouched({
      name: 1,
      rollNumber: 1,
      mobileNumber: 1,
      college: 1,
      department: 1,
      yearOfStudy: 1,
      email: 1,
      level: 1,
      events: 1,
      transactionRef: 1,
      screenshot: 1,
    });
    if (Object.keys(v).length) {
      const first = Object.keys(v)[0];
      document.getElementById(first === 'events' ? 'events-group' : first === 'level' ? 'level-group' : first)?.focus();
      toast('Please review the highlighted fields before submitting.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name.trim());
      fd.append('rollNumber', form.rollNumber.trim());
      fd.append('mobileNumber', form.mobileNumber.trim());
      fd.append('college', form.college.trim());
      fd.append('department', form.department.trim());
      fd.append('yearOfStudy', form.yearOfStudy.trim());
      fd.append('email', form.email.trim());
      fd.append('level', form.level);
      form.events.forEach((slug) => fd.append('events', slug));
      if (form.transactionRef.trim()) fd.append('transactionRef', form.transactionRef.trim());
      if (form.website) fd.append('website', form.website);
      if (screenshotFile) fd.append('screenshot', screenshotFile);

      const res = await api.register(fd);
      setDone(res);
      toast(res.message || 'Registration and payment details submitted!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof ApiError && err.errors && Object.keys(err.errors).length) setErrors(err.errors);
      setFormError(err.message);
      toast(err.message, 'error');
      setTimeout(() => errorRef.current?.focus(), 0);
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    const primaryRegId = done.registrations?.[0]?.registrationId || '';
    const statusQuery = `?registrationId=${encodeURIComponent(primaryRegId)}&email=${encodeURIComponent(done.student.email)}`;
    return (
      <PageShell>
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-xl text-night shadow-ticket">
          <div className="rounded-t-3xl bg-emerald-600 p-6 text-white">
            <p className="text-sm font-semibold">Registration &amp; Payment Submitted</p>
            <h1 className="mt-1 text-3xl font-extrabold">You&apos;re almost set, {done.student.name.split(' ')[0]}!</h1>
            <p className="mt-2 rounded-xl bg-white/15 p-3 text-sm font-medium">
              {done.message || 'Your payment details have been submitted successfully. Your payment is currently awaiting admin verification.'}
            </p>
          </div>
          <div className="space-y-5 rounded-b-3xl bg-paper p-6">
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {done.registrations.map((r) => (
                <li key={r.registrationId} className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <span className="font-semibold">{r.eventName}</span>
                  <span className="rounded-lg bg-slate-100 px-3 py-1 font-mono text-sm font-bold">{r.registrationId}</span>
                </li>
              ))}
            </ul>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 space-y-1.5">
              {done.payment?.paymentId && (
                <p><strong>Payment ID:</strong> <span className="font-mono font-bold">{done.payment.paymentId}</span></p>
              )}
              <p><strong>Registration fee:</strong> {inr(done.payment.amount)} ({done.student.level})</p>
              {done.payment?.transactionId && (
                <p><strong>UTR / Transaction ID:</strong> <span className="font-mono">{done.payment.transactionId}</span></p>
              )}
              <p>
                <strong>Payment status:</strong>{' '}
                <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                  {done.payment.status || 'PENDING'}
                </span>
              </p>
              <p className="pt-1 text-slate-600"><strong>Bring:</strong> your college ID. Report to the {config.venue} by {config.registrationTime} on {config.dateLabel}.</p>
            </div>
            <p className="text-sm text-slate-700">Save your Registration ID above to track your payment verification status for <strong>{done.student.email}</strong>.</p>
            <div className="flex flex-wrap gap-3">
              <Link to={`/status${statusQuery}`} className="btn btn-dark">Check payment status</Link>
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => {
                  setDone(null);
                  setForm({ ...empty });
                  clearFile();
                  setTouched({});
                  setErrors({});
                }}
              >
                Register another student
              </button>
              <Link to="/events" className="btn btn-outline-dark">Back to events</Link>
            </div>
          </div>
        </motion.div>
      </PageShell>
    );
  }

  const groups = [['UG', 'UG events'], ['PG', 'PG events'], ['Common', 'Common events']];
  const years = YEAR_OPTIONS[form.level] || ['1st Year', '2nd Year', '3rd Year', '4th Year'];

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold sm:text-5xl">Register for Mind Merge 2K27</h1>
          <p className="mt-3 max-w-xl text-white/80">All fields are required. You can register for more than one event.</p>
        </div>
        <Link to="/status" className="btn btn-ghost text-sm">Check payment status</Link>
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-8 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-6">
          <section className="space-y-5 rounded-2xl border border-white/15 bg-white/10 p-6">
            <h2 className="text-xl font-bold">Your details</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="name" label="Student name" error={errors.name}>
                <input id="name" name="name" autoComplete="name" className={`field ${errors.name ? 'field-error' : ''}`} value={form.name} onChange={set('name')} onBlur={blur('name')} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-error' : undefined} placeholder="As it should appear on your certificate" />
              </Field>
              <Field id="rollNumber" label="Roll number" error={errors.rollNumber}>
                <input id="rollNumber" name="rollNumber" autoComplete="off" className={`field ${errors.rollNumber ? 'field-error' : ''}`} value={form.rollNumber} onChange={set('rollNumber')} onBlur={blur('rollNumber')} aria-invalid={!!errors.rollNumber} aria-describedby={errors.rollNumber ? 'rollNumber-error' : undefined} placeholder="e.g. 21CS101" />
              </Field>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="email" label="Email address" error={errors.email} hint="We send your registration & payment updates here.">
                <input id="email" name="email" type="email" autoComplete="email" className={`field ${errors.email ? 'field-error' : ''}`} value={form.email} onChange={set('email')} onBlur={blur('email')} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} placeholder="name@college.edu" />
              </Field>
              <Field id="mobileNumber" label="Mobile number" error={errors.mobileNumber} hint="10-digit active WhatsApp/contact number.">
                <input id="mobileNumber" name="mobileNumber" type="tel" autoComplete="tel" className={`field ${errors.mobileNumber ? 'field-error' : ''}`} value={form.mobileNumber} onChange={set('mobileNumber')} onBlur={blur('mobileNumber')} aria-invalid={!!errors.mobileNumber} aria-describedby={errors.mobileNumber ? 'mobileNumber-error' : undefined} placeholder="e.g. 9876543210" />
              </Field>
            </div>

            <Field id="college" label="College name" error={errors.college}>
              <input id="college" name="college" autoComplete="organization" className={`field ${errors.college ? 'field-error' : ''}`} value={form.college} onChange={set('college')} onBlur={blur('college')} aria-invalid={!!errors.college} aria-describedby={errors.college ? 'college-error' : undefined} placeholder="Full name of your college" />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="department" label="Department" error={errors.department}>
                <input id="department" name="department" className={`field ${errors.department ? 'field-error' : ''}`} value={form.department} onChange={set('department')} onBlur={blur('department')} aria-invalid={!!errors.department} aria-describedby={errors.department ? 'department-error' : undefined} placeholder="e.g. MBA / B.Com / BBA / CSE" />
              </Field>
              <Field id="yearOfStudy" label="Year of study" error={errors.yearOfStudy}>
                <select id="yearOfStudy" name="yearOfStudy" className={`field ${errors.yearOfStudy ? 'field-error' : ''} [&>option]:text-night`} value={form.yearOfStudy} onChange={set('yearOfStudy')} onBlur={blur('yearOfStudy')} aria-invalid={!!errors.yearOfStudy} aria-describedby={errors.yearOfStudy ? 'yearOfStudy-error' : undefined}>
                  <option value="">Select year</option>
                  {years.map((yr) => <option key={yr} value={yr}>{yr}</option>)}
                </select>
              </Field>
            </div>

            <div>
              <p className="mb-1.5 text-sm font-semibold" id="level-label">UG / PG category</p>
              <div id="level-group" tabIndex={-1} role="radiogroup" aria-labelledby="level-label" className="grid max-w-xs grid-cols-2 gap-2">
                {['UG', 'PG'].map((l) => (
                  <label key={l} className={`cursor-pointer rounded-xl border px-4 py-3 text-center font-semibold transition has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-lime ${form.level === l ? 'border-flame bg-flame text-night' : 'border-white/25 bg-white/10 hover:bg-white/15'}`}>
                    <input type="radio" name="level" value={l} checked={form.level === l} onChange={() => chooseLevel(l)} className="sr-only" />
                    {l === 'UG' ? 'UG student' : 'PG student'}
                  </label>
                ))}
              </div>
              {errors.level && <p role="alert" className="mt-1 text-sm font-medium text-red-200">{errors.level}</p>}
            </div>
          </section>

          <section className="rounded-2xl border border-white/15 bg-white/10 p-6">
            <h2 className="text-xl font-bold">Select events</h2>
            <p className="mt-1 text-sm text-white/65">{form.level ? `Showing events open to ${form.level} students.` : 'Choose UG or PG above to unlock your events.'}</p>
            <div id="events-group" tabIndex={-1} role="group" aria-label="Events" className="mt-4 space-y-5">
              {groups.map(([cat, title]) => (
                <fieldset key={cat}>
                  <legend className="mb-2 text-sm font-semibold text-white/80">{title}</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {events.filter((e) => e.category === cat).map((e) => {
                      const ok = eligible(e);
                      const on = form.events.includes(e.slug);
                      return (
                        <label key={e.id} className={`flex items-start gap-3 rounded-xl border p-3 transition has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-lime ${!ok ? 'cursor-not-allowed border-white/10 opacity-40' : on ? 'cursor-pointer border-lime bg-lime/15' : 'cursor-pointer border-white/20 hover:bg-white/10'}`}>
                          <input type="checkbox" disabled={!ok} checked={on} onChange={() => toggle(e.slug)} className="mt-1 h-4 w-4 accent-flame" />
                          <span>
                            <span className="block font-medium leading-snug">{e.name}</span>
                            <span className={`mt-1 inline-block rounded-full px-2 text-[11px] font-semibold ${accent[e.category].pill}`}>{categoryLabel(e.category)}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
            {errors.events && <p role="alert" className="mt-3 text-sm font-medium text-red-200">{errors.events}</p>}
          </section>
        </div>

        <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-2xl bg-paper p-6 text-night shadow-ticket">
            <h2 className="text-xl font-bold text-royal">Registration fee &amp; Payment</h2>
            {fee !== null ? (
              <>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <p className="text-4xl font-extrabold text-royal">{inr(fee)}</p>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${form.level === 'UG' ? 'bg-sky/25 text-royal' : 'bg-grape/15 text-grape'}`}>
                    {form.level} Category Fee
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  Online fee for {form.level} students. Paid once per student. At the venue it is {inr(config.fees.onSpot[form.level])}.
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-600">Choose UG or PG on the left to view your payment QR code and fee.</p>
            )}

            {paymentEnabled && fee !== null && (
              <div className="mt-5 space-y-4 border-t border-slate-200 pt-5">
                <div className="rounded-xl border border-slate-200 bg-white p-4 text-center">
                  <span className={`inline-block rounded-full px-3 py-1 text-xs font-extrabold tracking-wide ${form.level === 'UG' ? 'bg-royal text-white' : 'bg-grape text-white'}`}>
                    {form.level} PAYMENT QR CODE — {inr(fee)}
                  </span>

                  <div className="mt-3 flex justify-center">
                    {!qrLoadError[form.level] && qrImageSrc ? (
                      <img
                        key={`${form.level}-${qrImageSrc}`}
                        src={qrImageSrc}
                        alt={`${form.level} payment QR code for ${inr(fee)}`}
                        onError={() => setQrLoadError((prev) => ({ ...prev, [form.level]: true }))}
                        className="h-52 w-52 rounded-xl border border-slate-200 bg-white object-contain p-2 sm:h-56 sm:w-56"
                      />
                    ) : upiLink ? (
                      <div className="rounded-xl border border-slate-200 bg-white p-3">
                        <QRCodeSVG value={upiLink} size={184} aria-label={`${form.level} UPI payment QR code`} />
                      </div>
                    ) : (
                      <div className="w-full rounded-xl border border-dashed border-amber-400 bg-amber-50 p-4 text-left text-xs text-amber-900">
                        <p className="font-bold">{form.level} Payment QR code image not placed yet</p>
                        <p className="mt-1">
                          Place the {form.level} QR image at <code className="font-mono font-semibold">client/public{qrImageSrc}</code> to display it here automatically.
                        </p>
                      </div>
                    )}
                  </div>

                  {config.payment.upiId && (
                    <div className="mt-3 text-xs text-slate-700">
                      <p>UPI ID: <span className="break-all font-mono font-bold">{config.payment.upiId}</span></p>
                      {upiLink && (
                        <a href={upiLink} className="mt-1 inline-block font-semibold text-royal underline-offset-4 hover:underline md:hidden">Open UPI app</a>
                      )}
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-slate-100 p-3.5 text-xs leading-relaxed text-slate-700">
                  <p className="font-bold text-slate-900">Payment instructions:</p>
                  <ol className="mt-1 list-decimal space-y-1 pl-4">
                    <li>Scan the <strong>{form.level}</strong> QR code above with any UPI app (GPay, PhonePe, Paytm, BHIM).</li>
                    <li>Pay the exact fee of <strong>{inr(fee)}</strong>.</li>
                    <li>Copy the 6–30 character <strong>UTR / Transaction ID</strong> from your payment receipt.</li>
                    <li>Upload a clear <strong>JPG, JPEG, or PNG</strong> screenshot of your payment confirmation below.</li>
                  </ol>
                </div>

                <div>
                  <label htmlFor="transactionRef" className="mb-1.5 block text-sm font-semibold">Transaction ID / UTR</label>
                  <input
                    id="transactionRef"
                    name="transactionRef"
                    className={`light-field font-mono ${errors.transactionRef ? '!border-red-500' : ''}`}
                    value={form.transactionRef}
                    onChange={set('transactionRef')}
                    onBlur={blur('transactionRef')}
                    aria-invalid={!!errors.transactionRef}
                    placeholder="e.g. 412345678901"
                    autoComplete="off"
                  />
                  {errors.transactionRef && <p role="alert" className="mt-1 text-sm font-medium text-red-600">{errors.transactionRef}</p>}
                </div>

                <div>
                  <label htmlFor="screenshot" className="mb-1.5 block text-sm font-semibold">
                    Payment screenshot <span className="font-normal text-slate-500">(JPG, JPEG, PNG · max {maxUploadMb} MB)</span>
                  </label>
                  <input
                    ref={fileInputRef}
                    id="screenshot"
                    name="screenshot"
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    onChange={handleFileChange}
                    aria-invalid={!!errors.screenshot}
                    className="block w-full cursor-pointer rounded-lg border border-slate-300 bg-white text-sm text-slate-700 file:mr-3 file:cursor-pointer file:rounded-l-lg file:border-0 file:bg-royal file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-royal-700"
                  />
                  {errors.screenshot && <p role="alert" className="mt-1 text-sm font-medium text-red-600">{errors.screenshot}</p>}

                  {screenshotFile && screenshotPreview && (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5">
                      <img src={screenshotPreview} alt="Selected payment screenshot preview" className="h-16 w-16 rounded-lg border border-slate-200 object-cover" />
                      <div className="min-w-0 flex-1 text-xs">
                        <p className="truncate font-semibold text-slate-800">{screenshotFile.name}</p>
                        <p className="text-slate-500">{(screenshotFile.size / 1024).toFixed(1)} KB</p>
                      </div>
                      <button type="button" onClick={clearFile} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
            {!paymentEnabled && <p className="mt-4 text-sm text-slate-600">The organizers will share payment details after you register.</p>}
          </section>

          {/* Honeypot for bots; hidden from people and assistive tech */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>Website<input tabIndex={-1} autoComplete="off" name="website" value={form.website} onChange={set('website')} /></label>
          </div>

          <AnimatePresence>
            {formError && (
              <motion.div ref={errorRef} tabIndex={-1} role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl border border-red-300/50 bg-red-500/20 p-4 text-sm font-medium">
                {formError}
              </motion.div>
            )}
          </AnimatePresence>

          <button type="submit" disabled={submitting} className="btn btn-primary w-full text-lg">
            {submitting
              ? (<><span className="h-5 w-5 animate-spin rounded-full border-2 border-night/30 border-t-night" /> Submitting…</>)
              : `Submit registration & payment${form.events.length > 1 ? ` (${form.events.length} events)` : ''}`}
          </button>
        </div>
      </form>
    </PageShell>
  );
}
```

### `client/src/Toast.jsx`

```jsx
import { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setItems((x) => [...x, { id, message, type }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), type === 'error' ? 7000 : 4000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,24rem)] flex-col gap-2">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              role={t.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${t.type === 'error' ? 'bg-red-600 text-white' : t.type === 'warn' ? 'bg-amber-400 text-slate-900' : 'bg-emerald-600 text-white'}`}
            >
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
```

### `client/tailwind.config.js`

```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        night: '#0c1241',
        royal: { DEFAULT: '#1d3fa8', 700: '#17318a', 800: '#12266b' },
        grape: { DEFAULT: '#5b2a9e', 400: '#8a5bd0' },
        flame: { DEFAULT: '#f7931e', 600: '#e07f0a' },
        sky: { DEFAULT: '#35c3f3' },
        lime: { DEFAULT: '#e6f04c' },
        paper: '#f4f5fb',
      },
      fontFamily: {
        sans: ['Outfit', 'system-ui', 'sans-serif'],
        mono: ['"Space Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: { ticket: '0 30px 60px -20px rgba(6,10,50,.6)' },
    },
  },
  plugins: [],
};
```

### `client/vercel.json`

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

### `client/vite.config.js`

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development, /api calls go to the Express server so no CORS setup is needed.
    proxy: { '/api': { target: process.env.VITE_DEV_API || 'http://localhost:5000', changeOrigin: true } },
  },
});
```

