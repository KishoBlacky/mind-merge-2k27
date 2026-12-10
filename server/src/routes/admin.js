const fs = require('fs');
const express = require('express');
const { Student, Payment, Event, Registration, ParticipationStatus } = require('../models');
const { asyncHandler, AppError, isDuplicateKey } = require('../utils/helpers');
const sch = require('../utils/schemas');
const { requireAdmin, requireRole } = require('../middleware/auth');
const { resolveScreenshotPath, fetchCloudScreenshotBuffer, uploadCertificateTemplateMiddleware } = require('../middleware/upload');
const certManager = require('../services/certificateDistributionService');
const { listRegistrations, getStats, hydrate } = require('../services/adminQueries');
const {
  listPayments,
  approvePayment,
  rejectPayment,
  markManualReview,
  retryPaymentEmail,
  ensurePaymentForStudent,
} = require('../services/paymentService');
const { logAdminAction } = require('../services/auditService');
const certs = require('../services/certificateService');
const { getReceiptPdfForPayment } = require('../services/receiptService');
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
    if (!payment || !payment.screenshot || (!payment.screenshot.relativePath && !payment.screenshot.cloudPublicId)) {
      throw new AppError(404, 'Payment screenshot not found.');
    }

    res.set({
      'Content-Type': payment.screenshot.mimeType || 'image/png',
      'Content-Disposition': `inline; filename="${payment.paymentId}-screenshot"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });

    if (payment.screenshot.storage === 'cloud' && payment.screenshot.cloudPublicId) {
      const buf = await fetchCloudScreenshotBuffer(payment.screenshot);
      return res.send(buf);
    }

    const filePath = resolveScreenshotPath(payment.screenshot.relativePath);
    if (!filePath || !fs.existsSync(filePath)) {
      throw new AppError(404, 'Screenshot file is missing from storage.');
    }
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

router.post(
  '/payments/:id/manual-review',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const { note } = sch.paymentManualReviewSchema.parse(req.body || {});
    const result = await markManualReview(req.params.id, note, req.admin, req);
    res.json(result);
  })
);

router.post(
  '/payments/:id/retry-email',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const result = await retryPaymentEmail(req.params.id, req.admin, req);
    res.json(result);
  })
);

router.get(
  '/payments/:id/receipt/download',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const { payment, receipt, pdf } = await getReceiptPdfForPayment(req.params.id);
    await logAdminAction({
      admin: req.admin,
      action: 'PAYMENT_RECEIPT_DOWNLOADED',
      targetType: 'Payment',
      targetId: payment.paymentId,
      details: { receiptNumber: receipt.receiptNumber },
      req,
    });
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="MindMerge2K27-Receipt-${receipt.receiptNumber}.pdf"`,
      'Content-Length': pdf.length,
      'Cache-Control': 'private, no-store',
    });
    res.send(pdf);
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

    if (status === 'APPROVED' || status === 'verified') {
      const result = await approvePayment(paymentDoc._id, req.admin, req);
      const updatedStudent = await Student.findById(student._id);
      return res.json({ payment: updatedStudent.payment, paymentRecord: result.payment, email: result.email });
    }
    if (status === 'REJECTED' || status === 'rejected') {
      const reason = note && note.trim().length >= 3 ? note.trim() : 'Rejected by administrator.';
      const result = await rejectPayment(paymentDoc._id, reason, req.admin, req);
      const updatedStudent = await Student.findById(student._id);
      return res.json({ payment: updatedStudent.payment, paymentRecord: result.payment, email: result.email });
    }

    const result = await markManualReview(paymentDoc._id, note, req.admin, req);
    const updatedStudent = await Student.findById(student._id);
    res.json({ payment: updatedStudent.payment, paymentRecord: result.payment, email: result.email });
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

// ── Certificate Template & Automated Bulk Distribution ─────
router.get('/certificates-manager/status', asyncHandler(async (req, res) => res.json(await certManager.getLiveStatus())));

router.get(
  '/certificates-manager/template/pdf',
  asyncHandler(async (req, res) => {
    const active = await certManager.getActiveTemplateBuffer();
    if (!active || !active.pdfBuffer) throw new AppError(404, 'No certificate PDF template has been uploaded yet.');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${active.template.originalFilename}"`,
      'Content-Length': active.pdfBuffer.length,
      'Cache-Control': 'private, no-store',
    });
    res.send(active.pdfBuffer);
  })
);

router.post(
  '/certificates-manager/template/upload',
  uploadCertificateTemplateMiddleware,
  asyncHandler(async (req, res) => {
    const template = await certManager.saveUploadedTemplate(req.file, req.admin, req);
    res.status(201).json({ template });
  })
);

router.put(
  '/certificates-manager/template/config',
  asyncHandler(async (req, res) => {
    const fields = sch.certificateTemplateFieldsSchema.parse(req.body.fields || req.body);
    const template = await certManager.updateTemplateFields(fields, req.admin, req);
    res.json({ template });
  })
);

router.delete(
  '/certificates-manager/template',
  asyncHandler(async (req, res) => {
    const result = await certManager.removeActiveTemplate(req.admin, req);
    res.json(result);
  })
);

router.get(
  '/certificates-manager/recipients',
  asyncHandler(async (req, res) => {
    const { level = '', eventId = '', search = '', eligibilityMode = 'approved_eligible', deliveryFilter = '' } = req.query;
    const data = await certManager.getRecipientOverview({ level, eventId, search, eligibilityMode, deliveryFilter });
    res.json(data);
  })
);

router.post(
  '/certificates-manager/preview-sample',
  asyncHandler(async (req, res) => {
    const registrationId = req.body?.registrationId ? sch.objectId.parse(req.body.registrationId) : undefined;
    const sampleData = !registrationId ? req.body?.sampleData : undefined;
    const { pdfBuffer, filename } = await certManager.generateSamplePdf({ registrationId, sampleData });
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${filename}"`,
      'Content-Length': pdfBuffer.length,
      'Cache-Control': 'private, no-store',
    });
    res.send(pdfBuffer);
  })
);

router.post(
  '/certificates-manager/test-email',
  asyncHandler(async (req, res) => {
    const data = sch.certificateTestEmailSchema.parse(req.body);
    const result = await certManager.sendTestCertificateEmail(data, req.admin, req);
    res.json(result);
  })
);

router.post(
  '/certificates-manager/distribute',
  asyncHandler(async (req, res) => {
    const options = sch.certificateDistributeSchema.parse(req.body || {});
    const result = await certManager.startBulkDistribution(options, req.admin, req);
    res.status(202).json(result);
  })
);

router.post(
  '/certificates-manager/retry-failed',
  asyncHandler(async (req, res) => {
    const campaignId = req.body?.campaignId ? sch.objectId.parse(req.body.campaignId) : undefined;
    const result = await certManager.retryFailedDistributions({ campaignId }, req.admin, req);
    res.status(202).json(result);
  })
);

router.get(
  '/certificates-manager/history',
  asyncHandler(async (req, res) => {
    const { status = 'all', search = '', eventId = '', page = 1, limit = 50 } = req.query;
    const data = await certManager.listDistributionHistory({ status, search, eventId, page, limit });
    res.json(data);
  })
);

router.get(
  '/certificates-manager/history/export',
  asyncHandler(async (req, res) => {
    const { status = 'all', search = '', eventId = '' } = req.query;
    const csv = await certManager.exportDistributionHistoryCsv({ status, search, eventId });
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="MindMerge2K27-Certificate-Distribution-History.csv"',
      'Content-Length': csv.length,
      'Cache-Control': 'private, no-store',
    });
    res.send(csv);
  })
);

router.get(
  '/certificates-manager/history/:id/download',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const { pdfBuffer, filename } = await certManager.getDistributionDownloadPdf(req.params.id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': pdfBuffer.length,
      'Cache-Control': 'private, no-store',
    });
    res.send(pdfBuffer);
  })
);

router.post(
  '/certificates-manager/history/:id/resend',
  asyncHandler(async (req, res) => {
    sch.objectId.parse(req.params.id);
    const confirmResend = Boolean(req.body?.confirmResend);
    const result = await certManager.resendSingleDistribution(req.params.id, { confirmResend }, req.admin, req);
    res.json(result);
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
