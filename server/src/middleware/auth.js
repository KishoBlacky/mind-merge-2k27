const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { AdminUser } = require('../models');
const { AppError, asyncHandler } = require('../utils/helpers');

const COOKIE_NAME = 'mm_admin_session';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

const signToken = (admin, { rememberMe = false } = {}) =>
  jwt.sign(
    {
      sub: String(admin._id),
      role: admin.role,
      tv: admin.tokenVersion || 0,
    },
    env.jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: rememberMe ? '7d' : env.jwtExpiresIn,
    }
  );

function cookieOptions(rememberMe = false) {
  return {
    httpOnly: true,
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.isProd,
    path: '/api/admin',
    ...(rememberMe ? { maxAge: SEVEN_DAYS_MS } : {}),
  };
}

function setSessionCookie(res, token, rememberMe = false) {
  res.cookie(COOKIE_NAME, token, cookieOptions(rememberMe));
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.isProd,
    path: '/api/admin',
  });
}

const requireAdmin = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  const cookies = parseCookies(req.headers.cookie);
  const token = bearer || cookies[COOKIE_NAME] || null;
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
  if ((payload.tv ?? 0) !== (admin.tokenVersion ?? 0)) {
    throw new AppError(401, 'Your session has ended. Please sign in again.');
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

module.exports = {
  COOKIE_NAME,
  signToken,
  setSessionCookie,
  clearSessionCookie,
  requireAdmin,
  requireRole,
};
