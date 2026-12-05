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
