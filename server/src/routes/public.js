const express = require('express');
const S = require('../config/symposium');
const { env } = require('../config/env');
const { getFees } = require('../config/fees');
const { Event } = require('../models');
const { asyncHandler, AppError } = require('../utils/helpers');
const { registerSchema, initiateUpiPaymentSchema, paymentStatusLookupSchema } = require('../utils/schemas');
const { registerLimiter, statusLookupLimiter } = require('../middleware/rateLimits');
const { uploadScreenshotMiddleware } = require('../middleware/upload');
const { register } = require('../services/registrationService');
const { buildUpiPaymentIntent, lookupStudentPaymentStatus } = require('../services/paymentService');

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
      currency: 'INR',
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

router.post(
  '/payment/initiate',
  statusLookupLimiter,
  asyncHandler(async (req, res) => {
    const { level } = initiateUpiPaymentSchema.parse(req.body);
    const intent = await buildUpiPaymentIntent(level);
    res.json(intent);
  })
);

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
