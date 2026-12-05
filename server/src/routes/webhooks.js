const crypto = require('crypto');
const express = require('express');
const { z } = require('zod');
const { env } = require('../config/env');
const { Payment } = require('../models');
const { asyncHandler, AppError } = require('../utils/helpers');
const { applyAutomatedDecision } = require('../services/paymentService');

const router = express.Router();

const webhookSchema = z.object({
  transactionId: z.string().trim().min(6).max(30).transform((s) => s.toUpperCase()),
  status: z.enum(['SUCCESS', 'FAILED', 'INVALID']),
  amount: z.number().nonnegative().optional(),
  source: z.string().trim().max(80).optional(),
  reason: z.string().trim().max(400).optional(),
});

function verifyWebhookSignature(req) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET || env.payment.webhookSecret;
  if (!secret) {
    throw new AppError(503, 'Webhook secret is not configured on the server.');
  }
  const sig = String(req.headers['x-webhook-signature'] || '').trim();
  if (!sig || !req.rawBody) {
    throw new AppError(401, 'Missing webhook signature.');
  }
  const expected = crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new AppError(401, 'Invalid webhook signature.');
  }
}

router.post(
  '/payment-verification',
  asyncHandler(async (req, res) => {
    verifyWebhookSignature(req);
    const payload = webhookSchema.parse(req.body);
    const payment = await Payment.findOne({ transactionId: payload.transactionId });
    if (!payment) throw new AppError(404, 'Payment record not found for transaction ID.');

    const updated = await applyAutomatedDecision(payment._id, payload);
    res.json({ ok: true, status: updated.status, paymentId: updated.paymentId });
  })
);

module.exports = router;
