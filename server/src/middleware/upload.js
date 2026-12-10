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
        new AppError(400, 'Invalid file type. Only JPG, JPEG and PNG payment screenshots are allowed.', {
          errors: { screenshot: 'Only JPG, JPEG and PNG images are allowed.' },
        })
      );
    }
    cb(null, true);
  },
}).single('screenshot');

/** Inspects magic bytes so disguised executables or renamed non-images are rejected before storing. */
function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mimeType: 'image/jpeg' };
  }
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

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || env.upload.cloudinary.cloudName;
  const apiKey = process.env.CLOUDINARY_API_KEY || env.upload.cloudinary.apiKey;
  const apiSecret = process.env.CLOUDINARY_API_SECRET || env.upload.cloudinary.apiSecret;
  const folder = process.env.CLOUDINARY_FOLDER || env.upload.cloudinary.folder;
  const apiBaseUrl = (process.env.CLOUDINARY_API_BASE_URL || env.upload.cloudinary.apiBaseUrl).replace(/\/$/, '');
  const configured = Boolean(
    cloudName && apiKey && apiSecret && !env.isPlaceholder(cloudName) && !env.isPlaceholder(apiKey) && !env.isPlaceholder(apiSecret)
  );
  return { configured, cloudName, apiKey, apiSecret, folder, apiBaseUrl };
}

function signCloudinaryParams(params, apiSecret) {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(toSign + apiSecret).digest('hex');
}

async function uploadToCloudinary(buffer, detected, originalName) {
  const cfg = getCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `pay-${crypto.randomUUID()}`;
  const signable = {
    folder: cfg.folder,
    public_id: publicId,
    timestamp,
    type: 'private',
  };
  const signature = signCloudinaryParams(signable, cfg.apiSecret);

  const fd = new FormData();
  fd.append('file', new Blob([buffer], { type: detected.mimeType }), `${publicId}${detected.ext}`);
  fd.append('api_key', cfg.apiKey);
  fd.append('timestamp', String(timestamp));
  fd.append('folder', cfg.folder);
  fd.append('public_id', publicId);
  fd.append('type', 'private');
  fd.append('signature', signature);

  const res = await fetch(`${cfg.apiBaseUrl}/${encodeURIComponent(cfg.cloudName)}/image/upload`, {
    method: 'POST',
    body: fd,
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.public_id) {
    throw new AppError(502, `Could not store payment screenshot in cloud storage: ${data.error?.message || res.status}`);
  }

  return {
    filename: `${publicId}${detected.ext}`,
    originalName: String(originalName || `${publicId}${detected.ext}`).slice(0, 120),
    mimeType: detected.mimeType,
    size: buffer.length,
    storage: 'cloud',
    relativePath: data.public_id,
    cloudPublicId: data.public_id,
    cloudVersion: data.version ? String(data.version) : undefined,
    cloudFormat: data.format || detected.ext.slice(1),
    cloudType: data.type || 'private',
  };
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

  const cloud = getCloudinaryConfig();
  if (cloud.configured) {
    return uploadToCloudinary(file.buffer, detected, file.originalname);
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

async function removeScreenshotFile(screenshotOrPath) {
  if (!screenshotOrPath) return;
  try {
    if (typeof screenshotOrPath === 'object' && screenshotOrPath.storage === 'cloud' && screenshotOrPath.cloudPublicId) {
      const cfg = getCloudinaryConfig();
      if (!cfg.configured) return;
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = signCloudinaryParams(
        { public_id: screenshotOrPath.cloudPublicId, timestamp, type: screenshotOrPath.cloudType || 'private' },
        cfg.apiSecret
      );
      const fd = new FormData();
      fd.append('public_id', screenshotOrPath.cloudPublicId);
      fd.append('type', screenshotOrPath.cloudType || 'private');
      fd.append('api_key', cfg.apiKey);
      fd.append('timestamp', String(timestamp));
      fd.append('signature', signature);
      await fetch(`${cfg.apiBaseUrl}/${encodeURIComponent(cfg.cloudName)}/image/destroy`, {
        method: 'POST',
        body: fd,
        signal: AbortSignal.timeout(10000),
      }).catch(() => {});
      return;
    }

    const rel = typeof screenshotOrPath === 'string' ? screenshotOrPath : screenshotOrPath.relativePath;
    if (!rel) return;
    const safeName = path.basename(rel);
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

/** Fetches a private Cloudinary screenshot server-side using a signed download URL for authenticated admins only. */
async function fetchCloudScreenshotBuffer(screenshot) {
  const cfg = getCloudinaryConfig();
  if (!cfg.configured || !screenshot?.cloudPublicId) {
    throw new AppError(500, 'Cloud screenshot storage is not configured.');
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const format = screenshot.cloudFormat || 'png';
  const signable = {
    format,
    public_id: screenshot.cloudPublicId,
    timestamp,
    type: screenshot.cloudType || 'private',
  };
  const signature = signCloudinaryParams(signable, cfg.apiSecret);
  const q = new URLSearchParams({
    public_id: screenshot.cloudPublicId,
    format,
    type: screenshot.cloudType || 'private',
    timestamp: String(timestamp),
    api_key: cfg.apiKey,
    signature,
  });
  const res = await fetch(`${cfg.apiBaseUrl}/${encodeURIComponent(cfg.cloudName)}/image/download?${q.toString()}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new AppError(404, 'Screenshot could not be retrieved from cloud storage.');
  }
  const arrayBuf = await res.arrayBuffer();
  return Buffer.from(arrayBuf);
}

const MAX_CERTIFICATE_PDF_BYTES = 8 * 1024 * 1024;

const uploadCertificateTemplateMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CERTIFICATE_PDF_BYTES,
    files: 1,
  },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    const isPdfMime = mime === 'application/pdf' || mime === 'application/x-pdf';
    if (ext !== '.pdf' || !isPdfMime) {
      return cb(
        new AppError(400, 'Invalid file type. Only PDF certificate files (.pdf) are allowed.', {
          errors: { certificate: 'Only PDF files are accepted.' },
        })
      );
    }
    cb(null, true);
  },
}).single('certificatePdf');

module.exports = {
  uploadScreenshotMiddleware,
  uploadCertificateTemplateMiddleware,
  MAX_CERTIFICATE_PDF_BYTES,
  saveScreenshotFile,
  removeScreenshotFile,
  resolveScreenshotPath,
  fetchCloudScreenshotBuffer,
  getCloudinaryConfig,
};
