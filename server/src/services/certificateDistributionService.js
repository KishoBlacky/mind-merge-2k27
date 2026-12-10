const { env } = require('../config/env');
const {
  Registration,
  ParticipationStatus,
  CertificateTemplate,
  CertificateCampaign,
  CertificateDistribution,
} = require('../models');
const { AppError, isDuplicateKey, escapeRegex } = require('../utils/helpers');
const { newCampaignId, newDistributionId } = require('../utils/ids');
const { toCanonicalPaymentStatus } = require('./paymentService');
const { sendMail } = require('./mailer');
const { personalizedCertificateEmail } = require('./emailTemplates');
const { logAdminAction } = require('./auditService');
const {
  toPdfBuffer,
  inspectPdfTemplate,
  personalizeCertificatePdf,
  buildCertificateFilename,
} = require('./certificateTemplatePdf');

const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STALE_LOCK_MS = 3 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const runningCampaigns = new Set();
const resumeTimers = new Map();
let quotaMonitorStarted = false;

const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

function isQuotaOrRateError(err) {
  const msg = String(err?.message || '').toLowerCase();
  const code = String(err?.responseCode || err?.code || '').toLowerCase();
  return (
    /5\.4\.5|daily user sending limit|sending limit|quota exceeded|rate limit|too many messages|try again later|421|454|4\.7\.0/.test(msg) ||
    ['421', '454', '550'].some((c) => code.includes(c) && /limit|quota|rate|many/.test(msg))
  );
}

function getEmailProviderProfile() {
  const host = String(env.smtp.host || '').toLowerCase();
  if (host.includes('gmail')) {
    return {
      host: env.smtp.host,
      providerName: 'Gmail SMTP (smtp.gmail.com)',
      configured: env.smtpConfigured,
      dailyLimitDefault: 450,
      providerDailyHardMax: 500,
      hourlyLimitDefault: 80,
      batchSizeDefault: 25,
      batchDelayMsDefault: 4000,
      itemDelayMsDefault: 350,
      restrictionNote:
        'Standard Gmail accounts permit up to 500 emails per rolling 24 hours via SMTP (Workspace up to 2,000/day). Default 450/day & 80/hr safe thresholds prevent temporary blocks and auto-pause/resume seamlessly.',
    };
  }
  if (host.includes('brevo') || host.includes('sendinblue')) {
    return {
      host: env.smtp.host,
      providerName: 'Brevo SMTP',
      configured: env.smtpConfigured,
      dailyLimitDefault: 300,
      providerDailyHardMax: 300,
      hourlyLimitDefault: 100,
      batchSizeDefault: 25,
      batchDelayMsDefault: 3000,
      itemDelayMsDefault: 200,
      restrictionNote: 'Brevo free tier permits 300 emails/day; paid plans increase quota based on your tier.',
    };
  }
  return {
    host: env.smtp.host || 'Not configured',
    providerName: env.smtpConfigured ? `SMTP (${env.smtp.host})` : 'SMTP Not Configured',
    configured: env.smtpConfigured,
    dailyLimitDefault: 500,
    providerDailyHardMax: 2000,
    hourlyLimitDefault: 100,
    batchSizeDefault: 25,
    batchDelayMsDefault: 3000,
    itemDelayMsDefault: 200,
    restrictionNote: 'Respects configured daily and hourly SMTP caps and auto-pauses when provider quota limits occur.',
  };
}

async function getQuotaUsage() {
  const now = Date.now();
  const dayAgo = new Date(now - DAY_MS);
  const hourAgo = new Date(now - HOUR_MS);

  const [sentLast24h, sentLast1h, oldest24h, oldest1h] = await Promise.all([
    CertificateDistribution.countDocuments({ status: 'sent', sentAt: { $gte: dayAgo } }),
    CertificateDistribution.countDocuments({ status: 'sent', sentAt: { $gte: hourAgo } }),
    CertificateDistribution.findOne({ status: 'sent', sentAt: { $gte: dayAgo } }).sort({ sentAt: 1 }).select('sentAt').lean(),
    CertificateDistribution.findOne({ status: 'sent', sentAt: { $gte: hourAgo } }).sort({ sentAt: 1 }).select('sentAt').lean(),
  ]);

  return {
    sentLast24h,
    sentLast1h,
    oldest24hAt: oldest24h?.sentAt || null,
    oldest1hAt: oldest1h?.sentAt || null,
  };
}

function serializeTemplate(doc) {
  if (!doc) return null;
  return {
    id: doc._id,
    originalFilename: doc.originalFilename,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    sha256: doc.sha256,
    pageWidth: doc.pageWidth,
    pageHeight: doc.pageHeight,
    pageCount: doc.pageCount,
    fields: doc.fields,
    uploadedAt: doc.uploadedAt,
    updatedAt: doc.updatedAt,
  };
}

function extractTemplateBuffer(templateDoc) {
  if (!templateDoc) return null;
  if (typeof templateDoc.pdfBase64 === 'string' && templateDoc.pdfBase64.length > 0) {
    return Buffer.from(templateDoc.pdfBase64, 'base64');
  }
  return toPdfBuffer(templateDoc.pdfData);
}

async function getActiveTemplate({ includeBuffer = false } = {}) {
  const q = CertificateTemplate.findOne({ key: 'active' });
  if (includeBuffer) q.select('+pdfBase64 +pdfData');
  return q;
}

async function hasRunningCampaign() {
  const active = await CertificateCampaign.findOne({ status: { $in: ['Processing', 'Sending'] } }).lean();
  return Boolean(active);
}

async function saveUploadedTemplate(file, admin, req) {
  if (!file || !file.buffer) {
    throw new AppError(400, 'Select a valid PDF certificate template to upload.');
  }
  if (await hasRunningCampaign()) {
    throw new AppError(409, 'Wait until the active certificate distribution finishes before replacing the PDF.');
  }

  const meta = await inspectPdfTemplate(file.buffer);
  const existing = await getActiveTemplate();
  const fields = existing?.fields || CertificateTemplate.DEFAULT_FIELDS;

  const updated = await CertificateTemplate.findOneAndUpdate(
    { key: 'active' },
    {
      $set: {
        originalFilename: String(file.originalname || 'certificate-template.pdf').slice(0, 160),
        mimeType: 'application/pdf',
        sizeBytes: file.buffer.length,
        sha256: meta.sha256,
        pageWidth: meta.pageWidth,
        pageHeight: meta.pageHeight,
        pageCount: meta.pageCount,
        pdfBase64: file.buffer.toString('base64'),
        pdfData: undefined,
        fields,
        uploadedBy: admin._id,
        uploadedAt: new Date(),
        updatedBy: admin._id,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await logAdminAction({
    admin,
    action: existing ? 'CERTIFICATE_TEMPLATE_REPLACED' : 'CERTIFICATE_TEMPLATE_UPLOADED',
    targetType: 'CertificateTemplate',
    targetId: meta.sha256.slice(0, 12),
    details: { filename: updated.originalFilename, sizeBytes: updated.sizeBytes, pageWidth: meta.pageWidth, pageHeight: meta.pageHeight },
    req,
  });

  return serializeTemplate(updated);
}

async function updateTemplateFields(fieldsPayload, admin, req) {
  const existing = await getActiveTemplate();
  if (!existing) {
    throw new AppError(404, 'Upload a certificate PDF template first.');
  }

  const updated = await CertificateTemplate.findOneAndUpdate(
    { key: 'active' },
    {
      $set: {
        fields: fieldsPayload,
        updatedBy: admin._id,
      },
    },
    { new: true, runValidators: true }
  );

  await logAdminAction({
    admin,
    action: 'CERTIFICATE_TEMPLATE_CONFIGURED',
    targetType: 'CertificateTemplate',
    targetId: existing.sha256.slice(0, 12),
    details: { updatedFields: Object.keys(fieldsPayload || {}) },
    req,
  });

  return serializeTemplate(updated);
}

async function removeActiveTemplate(admin, req) {
  if (await hasRunningCampaign()) {
    throw new AppError(409, 'Cannot remove the certificate template while a distribution job is active.');
  }
  const existing = await getActiveTemplate();
  if (!existing) throw new AppError(404, 'No uploaded certificate template found.');

  await CertificateTemplate.deleteOne({ key: 'active' });
  await logAdminAction({
    admin,
    action: 'CERTIFICATE_TEMPLATE_REMOVED',
    targetType: 'CertificateTemplate',
    targetId: existing.sha256.slice(0, 12),
    details: { filename: existing.originalFilename },
    req,
  });
  return { removed: true };
}

/**
 * Evaluates all registrations in MongoDB and builds eligibility counts + filtered recipient rows.
 */
async function getRecipientOverview({ level = '', eventId = '', search = '', eligibilityMode = 'approved_eligible', deliveryFilter = '' } = {}) {
  const activeTemplate = await getActiveTemplate();
  const sha = activeTemplate?.sha256 || null;

  const [regs, parts, dists] = await Promise.all([
    Registration.find({}).sort({ createdAt: -1 }).populate('student').populate('event').lean(),
    ParticipationStatus.find({}).lean(),
    sha ? CertificateDistribution.find({ templateSha256: sha }).lean() : Promise.resolve([]),
  ]);

  const partMap = new Map(parts.map((p) => [String(p.registration), p.status]));
  const distMap = new Map(dists.map((d) => [String(d.registration), d]));
  const searchLower = String(search || '').trim().toLowerCase();

  let totalRegistrations = 0;
  let eligibleParticipants = 0;
  let excludedParticipants = 0;
  let ugParticipants = 0;
  let pgParticipants = 0;
  let generatedCount = 0;
  let sentCount = 0;
  let pendingCount = 0;
  let failedCount = 0;

  const eventMap = new Map();
  const recipients = [];

  for (const reg of regs) {
    if (!reg.student || !reg.event) continue;
    totalRegistrations++;

    const student = reg.student;
    const event = reg.event;
    const payStatus = toCanonicalPaymentStatus(student.payment?.status || reg.registrationStatus);
    const partStatus = partMap.get(String(reg._id)) || 'registered';
    const validEmail = EMAIL_RX.test(String(student.email || '').trim());
    const approved = payStatus === 'APPROVED' || reg.registrationStatus === 'APPROVED';

    let isEligible = false;
    let exclusionReason = '';
    if (!validEmail) {
      exclusionReason = 'Invalid or missing email';
    } else if (!approved) {
      exclusionReason = payStatus === 'REJECTED' ? 'Registration rejected' : 'Payment not approved';
    } else if (partStatus === 'not_completed') {
      exclusionReason = 'Marked Not Completed';
    } else if (eligibilityMode === 'completed_only' && partStatus !== 'completed') {
      exclusionReason = 'Awaiting Completed status';
    } else {
      isEligible = true;
    }

    const evKey = String(event._id);
    if (!eventMap.has(evKey)) {
      eventMap.set(evKey, {
        eventId: evKey,
        eventName: event.name,
        category: event.category,
        total: 0,
        eligible: 0,
        sent: 0,
        pending: 0,
        failed: 0,
      });
    }
    const evStat = eventMap.get(evKey);
    evStat.total++;

    const dist = distMap.get(String(reg._id)) || null;
    const deliveryStatus = dist ? dist.status : 'not_started';

    if (isEligible) {
      eligibleParticipants++;
      evStat.eligible++;
      if (student.level === 'UG') ugParticipants++;
      else if (student.level === 'PG') pgParticipants++;

      if (dist) {
        generatedCount++;
        if (dist.status === 'sent') {
          sentCount++;
          evStat.sent++;
        } else if (dist.status === 'failed') {
          failedCount++;
          evStat.failed++;
        } else {
          pendingCount++;
          evStat.pending++;
        }
      } else {
        pendingCount++;
        evStat.pending++;
      }
    } else {
      excludedParticipants++;
    }

    // Apply recipient table filters
    if (level && student.level !== level) continue;
    if (eventId && String(event._id) !== String(eventId)) continue;
    if (deliveryFilter === 'eligible_only' && !isEligible) continue;
    if (deliveryFilter === 'sent' && deliveryStatus !== 'sent') continue;
    if (deliveryFilter === 'failed' && deliveryStatus !== 'failed') continue;
    if (deliveryFilter === 'pending' && (!isEligible || deliveryStatus === 'sent')) continue;
    if (deliveryFilter === 'excluded' && isEligible) continue;

    if (searchLower) {
      const hay = `${student.name} ${student.email} ${student.college} ${student.rollNumber} ${event.name} ${reg.registrationId}`.toLowerCase();
      if (!hay.includes(searchLower)) continue;
    }

    recipients.push({
      registrationObjectId: String(reg._id),
      registrationId: reg.registrationId,
      studentObjectId: String(student._id),
      name: student.name,
      rollNumber: student.rollNumber,
      college: student.college,
      email: student.email,
      level: student.level,
      eventId: String(event._id),
      eventName: event.name,
      paymentStatus: payStatus,
      participationStatus: partStatus,
      eligible: isEligible,
      exclusionReason,
      distribution: dist
        ? {
            id: String(dist._id),
            distributionId: dist.distributionId,
            status: dist.status,
            generatedFilename: dist.generatedFilename,
            sentAt: dist.sentAt,
            failureReason: dist.failureReason,
            attempts: dist.attempts,
            resendCount: dist.resendCount,
          }
        : null,
    });
  }

  return {
    summary: {
      totalRegistrations,
      eligibleParticipants,
      excludedParticipants,
      ugParticipants,
      pgParticipants,
      certificatesGenerated: generatedCount,
      certificatesSent: sentCount,
      pendingCertificates: pendingCount,
      failedDeliveries: failedCount,
      eventWise: [...eventMap.values()],
    },
    recipients,
  };
}

async function generateSamplePdf({ registrationId, sampleData } = {}) {
  const template = await getActiveTemplate({ includeBuffer: true });
  if (!template) {
    throw new AppError(404, 'Upload a certificate PDF template first.');
  }

  let participant;
  if (registrationId) {
    const reg = await Registration.findById(registrationId).populate('student').populate('event');
    if (!reg || !reg.student || !reg.event) {
      throw new AppError(404, 'Selected participant registration was not found.');
    }
    participant = {
      registrationId: reg.registrationId,
      studentName: reg.student.name,
      college: reg.student.college,
      eventName: reg.event.name,
      email: reg.student.email,
    };
  } else if (sampleData) {
    participant = {
      registrationId: 'MM27-PREVIEW',
      studentName: sampleData.studentName || 'Sample Participant',
      college: sampleData.college || 'Nandha Engineering College',
      eventName: sampleData.eventName || 'Business Quiz',
    };
  } else {
    throw new AppError(400, 'Select a participant to preview their personalized certificate.');
  }

  const pdfBuffer = await personalizeCertificatePdf({
    templateBuffer: extractTemplateBuffer(template),
    fields: template.fields,
    participant,
  });

  return {
    pdfBuffer,
    filename: buildCertificateFilename(participant),
    participant,
  };
}

async function sendTestCertificateEmail({ toEmail, registrationId }, admin, req) {
  const cleanEmail = String(toEmail || '').trim().toLowerCase();
  if (!EMAIL_RX.test(cleanEmail)) {
    throw new AppError(400, 'Enter a valid recipient email address for the test email.');
  }
  const template = await getActiveTemplate({ includeBuffer: true });
  if (!template) {
    throw new AppError(404, 'Upload a certificate PDF template before sending a test email.');
  }

  const { pdfBuffer, filename, participant } = await generateSamplePdf(
    registrationId
      ? { registrationId }
      : {
          sampleData: {
            studentName: admin.name || 'Test Participant',
            college: 'Nandha Engineering College',
            eventName: 'Business Quiz',
          },
        }
  );

  const mail = personalizedCertificateEmail({
    studentName: participant.studentName,
    college: participant.college,
    eventName: participant.eventName,
  });

  await sendMail({
    to: cleanEmail,
    ...mail,
    attachments: [{ filename, content: pdfBuffer, contentType: 'application/pdf' }],
  });

  await logAdminAction({
    admin,
    action: 'CERTIFICATE_TEST_EMAIL_SENT',
    targetType: 'CertificateTemplate',
    targetId: template.sha256.slice(0, 12),
    details: { toEmail: cleanEmail, filename, participantName: participant.studentName },
    req,
  });

  return {
    sent: true,
    toEmail: cleanEmail,
    filename,
    participant,
  };
}

async function refreshCampaignCounters(campaignId) {
  const rows = await CertificateDistribution.find({ campaign: campaignId }).select('status generatedAt').lean();
  const totalRecipients = rows.length;
  const generatedCount = rows.filter((r) => Boolean(r.generatedAt)).length;
  const sentCount = rows.filter((r) => r.status === 'sent').length;
  const failedCount = rows.filter((r) => r.status === 'failed').length;
  const pendingCount = rows.filter((r) => r.status === 'pending' || r.status === 'generating' || r.status === 'sending').length;

  await CertificateCampaign.updateOne(
    { _id: campaignId },
    {
      $set: {
        'counters.totalRecipients': totalRecipients,
        'counters.generatedCount': generatedCount,
        'counters.sentCount': sentCount,
        'counters.failedCount': failedCount,
        'counters.pendingCount': pendingCount,
      },
    }
  );
  return { totalRecipients, generatedCount, sentCount, failedCount, pendingCount };
}

function scheduleCampaignResume(campaignId, resumeAt) {
  const key = String(campaignId);
  if (resumeTimers.has(key)) {
    clearTimeout(resumeTimers.get(key));
    resumeTimers.delete(key);
  }
  const delayMs = Math.max(1000, Math.min(new Date(resumeAt).getTime() - Date.now(), 6 * HOUR_MS));
  const timer = setTimeout(() => {
    resumeTimers.delete(key);
    processCampaignQueue(key).catch((err) => {
      console.error('[cert-queue] Auto-resume failed:', err.message);
    });
  }, delayMs);
  if (typeof timer.unref === 'function') timer.unref();
  resumeTimers.set(key, timer);
}

/**
 * Background batch processor: pulls pending rows in controlled batches, generates personalized PDFs,
 * sends emails via the configured SMTP provider, respects quotas, and tracks live progress.
 */
async function processCampaignQueue(campaignId) {
  const key = String(campaignId);
  if (runningCampaigns.has(key)) return;
  runningCampaigns.add(key);

  try {
    const campaign = await CertificateCampaign.findById(key);
    if (!campaign) return;

    const template = await CertificateTemplate.findOne({ sha256: campaign.templateSha256 }).select('+pdfBase64 +pdfData');
    const templateBuf = extractTemplateBuffer(template);
    if (!template || !templateBuf) {
      await CertificateCampaign.updateOne(
        { _id: campaign._id },
        { $set: { status: 'Failed', lastError: 'Uploaded certificate template PDF is no longer available.', completedAt: new Date() } }
      );
      return;
    }

    // Recover any stale locks from crashed server restarts
    const staleBefore = new Date(Date.now() - STALE_LOCK_MS);
    await CertificateDistribution.updateMany(
      { campaign: campaign._id, status: { $in: ['generating', 'sending'] }, lockedAt: { $lt: staleBefore } },
      { $set: { status: 'pending' }, $unset: { lockedAt: '' } }
    );

    await CertificateCampaign.updateOne(
      { _id: campaign._id },
      { $set: { status: 'Sending', pauseReason: '', resumeAfter: null } }
    );

    const cfg = campaign.batchConfig || {};
    const batchSize = Math.max(1, Math.min(100, Number(cfg.batchSize) || 25));
    const batchDelayMs = Math.max(0, Number(cfg.batchDelayMs) ?? 4000);
    const itemDelayMs = Math.max(0, Number(cfg.itemDelayMs) ?? 350);
    const dailyLimit = Math.max(1, Number(cfg.dailyLimit) || 450);
    const hourlyLimit = Math.max(1, Number(cfg.hourlyLimit) || 80);

    let batchNo = campaign.counters?.currentBatch || 0;
    let pausedByQuota = false;

    while (true) {
      const pendingBatch = await CertificateDistribution.find({
        campaign: campaign._id,
        status: 'pending',
      })
        .sort({ createdAt: 1 })
        .limit(batchSize)
        .select('_id')
        .lean();

      if (!pendingBatch.length) break;

      batchNo += 1;
      await CertificateCampaign.updateOne({ _id: campaign._id }, { $set: { 'counters.currentBatch': batchNo } });

      for (const rowMeta of pendingBatch) {
        // Check rolling daily & hourly quotas before claiming item
        const quota = await getQuotaUsage();
        if (quota.sentLast24h >= dailyLimit) {
          const resumeAt = quota.oldest24hAt
            ? new Date(new Date(quota.oldest24hAt).getTime() + DAY_MS + 60000)
            : new Date(Date.now() + HOUR_MS);
          await CertificateCampaign.updateOne(
            { _id: campaign._id },
            {
              $set: {
                status: 'Paused – Daily Limit Reached',
                pauseReason: `Daily SMTP cap (${dailyLimit} emails / 24h) reached (${quota.sentLast24h} sent). Auto-resuming when quota resets.`,
                resumeAfter: resumeAt,
              },
            }
          );
          await refreshCampaignCounters(campaign._id);
          scheduleCampaignResume(campaign._id, resumeAt);
          pausedByQuota = true;
          break;
        }
        if (quota.sentLast1h >= hourlyLimit) {
          const resumeAt = quota.oldest1hAt
            ? new Date(new Date(quota.oldest1hAt).getTime() + HOUR_MS + 30000)
            : new Date(Date.now() + 15 * 60000);
          await CertificateCampaign.updateOne(
            { _id: campaign._id },
            {
              $set: {
                status: 'Paused – Daily Limit Reached',
                pauseReason: `Hourly SMTP rate threshold (${hourlyLimit}/hour) reached. Waiting until rolling window clears.`,
                resumeAfter: resumeAt,
              },
            }
          );
          await refreshCampaignCounters(campaign._id);
          scheduleCampaignResume(campaign._id, resumeAt);
          pausedByQuota = true;
          break;
        }

        // Atomically claim this distribution row (prevents duplicate sends even across concurrent workers)
        const claimed = await CertificateDistribution.findOneAndUpdate(
          {
            _id: rowMeta._id,
            status: 'pending',
          },
          {
            $set: { status: 'generating', lockedAt: new Date(), lastAttemptAt: new Date() },
            $inc: { attempts: 1 },
          },
          { new: true }
        );
        if (!claimed) continue;

        try {
          const pdfBuffer = await personalizeCertificatePdf({
            templateBuffer: templateBuf,
            fields: claimed.fieldsConfig || campaign.fieldsSnapshot,
            participant: claimed.snapshot,
          });

          await CertificateDistribution.updateOne(
            { _id: claimed._id },
            { $set: { status: 'sending', generatedAt: claimed.generatedAt || new Date() } }
          );

          const mail = personalizedCertificateEmail({
            studentName: claimed.snapshot.studentName,
            college: claimed.snapshot.college,
            eventName: claimed.snapshot.eventName,
          });

          await sendMail({
            to: claimed.snapshot.email,
            ...mail,
            attachments: [
              {
                filename: claimed.generatedFilename,
                content: pdfBuffer,
                contentType: 'application/pdf',
              },
            ],
          });

          await CertificateDistribution.updateOne(
            { _id: claimed._id },
            {
              $set: { status: 'sent', sentAt: new Date(), failureReason: '' },
              $unset: { lockedAt: '' },
            }
          );
        } catch (err) {
          if (isQuotaOrRateError(err)) {
            await CertificateDistribution.updateOne(
              { _id: claimed._id },
              {
                $set: { status: 'pending', failureReason: String(err.message).slice(0, 280) },
                $unset: { lockedAt: '' },
              }
            );
            const resumeAt = new Date(Date.now() + 60 * 60 * 1000);
            await CertificateCampaign.updateOne(
              { _id: campaign._id },
              {
                $set: {
                  status: 'Paused – Daily Limit Reached',
                  pauseReason: `Mail provider quota/rate limit encountered: ${String(err.message).slice(0, 180)}`,
                  resumeAfter: resumeAt,
                },
              }
            );
            await refreshCampaignCounters(campaign._id);
            scheduleCampaignResume(campaign._id, resumeAt);
            pausedByQuota = true;
            break;
          }

          await CertificateDistribution.updateOne(
            { _id: claimed._id },
            {
              $set: { status: 'failed', failureReason: String(err.message).slice(0, 280) },
              $unset: { lockedAt: '' },
            }
          );
        }

        await refreshCampaignCounters(campaign._id);
        await sleep(itemDelayMs);
      }

      if (pausedByQuota) break;

      const remaining = await CertificateDistribution.countDocuments({ campaign: campaign._id, status: 'pending' });
      if (remaining > 0) {
        await sleep(batchDelayMs);
      }
    }

    if (!pausedByQuota) {
      const counts = await refreshCampaignCounters(campaign._id);
      let finalStatus = 'Completed';
      if (counts.failedCount > 0 && counts.sentCount === 0) finalStatus = 'Failed';
      else if (counts.failedCount > 0) finalStatus = 'Completed with Errors';

      await CertificateCampaign.updateOne(
        { _id: campaign._id },
        { $set: { status: finalStatus, completedAt: new Date(), pauseReason: '', resumeAfter: null } }
      );
    }
  } catch (err) {
    console.error('[cert-queue] Campaign error:', err);
    await CertificateCampaign.updateOne(
      { _id: key },
      { $set: { status: 'Failed', lastError: String(err.message).slice(0, 300), completedAt: new Date() } }
    ).catch(() => {});
  } finally {
    runningCampaigns.delete(key);
  }
}

async function startBulkDistribution(options, admin, req) {
  const template = await getActiveTemplate({ includeBuffer: true });
  if (!template) {
    throw new AppError(404, 'Upload a certificate PDF template before starting distribution.');
  }
  if (!env.smtpConfigured) {
    throw new AppError(400, 'SMTP email service is not configured on the server.');
  }
  if (await hasRunningCampaign()) {
    throw new AppError(409, 'A certificate distribution batch job is already running.');
  }

  const profile = getEmailProviderProfile();
  const {
    level = '',
    eventId = '',
    search = '',
    eligibilityMode = 'approved_eligible',
    batchSize = profile.batchSizeDefault,
    batchDelayMs = profile.batchDelayMsDefault,
    itemDelayMs = profile.itemDelayMsDefault,
    dailyLimit = profile.dailyLimitDefault,
    hourlyLimit = profile.hourlyLimitDefault,
  } = options || {};

  const overview = await getRecipientOverview({ level, eventId, search, eligibilityMode, deliveryFilter: 'eligible_only' });
  const eligible = overview.recipients;
  if (!eligible.length) {
    throw new AppError(400, 'No eligible participants match the selected criteria.');
  }

  // Filter out participants who have ALREADY received this template PDF or already have a distribution record
  const existingDists = await CertificateDistribution.find({
    templateSha256: template.sha256,
    registration: { $in: eligible.map((r) => r.registrationObjectId) },
  }).lean();
  const existingByReg = new Map(existingDists.map((d) => [String(d.registration), d]));

  const toQueue = [];
  let alreadySentSkipped = 0;
  for (const r of eligible) {
    const existing = existingByReg.get(r.registrationObjectId);
    if (existing && existing.status === 'sent') {
      alreadySentSkipped++;
      continue;
    }
    toQueue.push({ recipient: r, existing });
  }

  if (!toQueue.length) {
    throw new AppError(
      409,
      `All ${alreadySentSkipped} eligible recipient(s) have already received this certificate. Use Retry Failed or individual Resend if needed.`
    );
  }

  const safeBatchSize = Math.max(1, Math.min(100, Number(batchSize) || 25));
  const totalBatches = Math.ceil(toQueue.length / safeBatchSize);

  const campaign = await CertificateCampaign.create({
    campaignId: newCampaignId(),
    templateSha256: template.sha256,
    templateFilename: template.originalFilename,
    fieldsSnapshot: template.fields,
    filter: { level, eventId, search, eligibilityMode },
    status: 'Processing',
    batchConfig: {
      batchSize: safeBatchSize,
      batchDelayMs: Math.max(0, Math.min(300000, Number(batchDelayMs) ?? profile.batchDelayMsDefault)),
      itemDelayMs: Math.max(0, Math.min(30000, Number(itemDelayMs) ?? profile.itemDelayMsDefault)),
      dailyLimit: Math.max(1, Math.min(50000, Number(dailyLimit) || profile.dailyLimitDefault)),
      hourlyLimit: Math.max(1, Math.min(10000, Number(hourlyLimit) || profile.hourlyLimitDefault)),
    },
    counters: {
      totalRecipients: toQueue.length,
      generatedCount: 0,
      sentCount: 0,
      failedCount: 0,
      pendingCount: toQueue.length,
      currentBatch: 0,
      totalBatches,
    },
    startedAt: new Date(),
    createdBy: admin._id,
  });

  // Upsert / create distribution rows atomically with duplicate prevention
  for (const { recipient: r, existing } of toQueue) {
    const filename = buildCertificateFilename({
      registrationId: r.registrationId,
      studentName: r.name,
    });

    if (existing) {
      // Previously failed or pending row for same template -> re-point to this retry campaign
      await CertificateDistribution.updateOne(
        { _id: existing._id, status: { $ne: 'sent' } },
        {
          $set: {
            campaign: campaign._id,
            templateFilename: template.originalFilename,
            fieldsConfig: template.fields,
            generatedFilename: filename,
            status: 'pending',
            failureReason: '',
          },
          $unset: { lockedAt: '' },
        }
      );
    } else {
      try {
        await CertificateDistribution.create({
          distributionId: newDistributionId(),
          campaign: campaign._id,
          templateSha256: template.sha256,
          templateFilename: template.originalFilename,
          registration: r.registrationObjectId,
          student: r.studentObjectId,
          event: r.eventId,
          snapshot: {
            registrationId: r.registrationId,
            studentName: r.name,
            college: r.college,
            eventName: r.eventName,
            email: r.email,
            category: r.level,
          },
          fieldsConfig: template.fields,
          generatedFilename: filename,
          status: 'pending',
        });
      } catch (err) {
        if (!isDuplicateKey(err)) throw err;
      }
    }
  }

  await refreshCampaignCounters(campaign._id);

  await logAdminAction({
    admin,
    action: 'CERTIFICATE_BULK_DISTRIBUTION_STARTED',
    targetType: 'CertificateCampaign',
    targetId: campaign.campaignId,
    details: {
      queuedCount: toQueue.length,
      alreadySentSkipped,
      templateFilename: template.originalFilename,
      batchSize: safeBatchSize,
    },
    req,
  });

  // Launch background worker asynchronously without blocking HTTP response
  setImmediate(() => {
    processCampaignQueue(campaign._id).catch((err) => {
      console.error('[cert-queue] Unhandled worker failure:', err);
    });
  });

  return {
    campaign,
    queuedCount: toQueue.length,
    alreadySentSkipped,
  };
}

async function retryFailedDistributions({ campaignId } = {}, admin, req) {
  if (await hasRunningCampaign()) {
    throw new AppError(409, 'Wait for the current distribution run to finish before retrying failed emails.');
  }

  const template = await getActiveTemplate({ includeBuffer: true });
  const sha = template?.sha256;

  const query = campaignId
    ? { campaign: campaignId, status: 'failed' }
    : sha
      ? { templateSha256: sha, status: 'failed' }
      : { status: 'failed' };

  const failedRows = await CertificateDistribution.find(query).lean();
  if (!failedRows.length) {
    throw new AppError(404, 'There are no failed certificate deliveries to retry.');
  }

  // Strictly group under the latest campaign (or campaignId passed) without modifying 'sent' rows
  const targetCampaignId = campaignId || failedRows[0].campaign;
  const campaign = await CertificateCampaign.findById(targetCampaignId);
  if (!campaign) {
    throw new AppError(404, 'Original certificate campaign record was not found.');
  }

  await CertificateDistribution.updateMany(
    { _id: { $in: failedRows.map((r) => r._id) }, status: 'failed' },
    { $set: { status: 'pending', campaign: campaign._id, failureReason: '' }, $unset: { lockedAt: '' } }
  );

  await CertificateCampaign.updateOne(
    { _id: campaign._id },
    { $set: { status: 'Processing', completedAt: null, pauseReason: '', resumeAfter: null } }
  );
  await refreshCampaignCounters(campaign._id);

  await logAdminAction({
    admin,
    action: 'CERTIFICATE_RETRY_FAILED_STARTED',
    targetType: 'CertificateCampaign',
    targetId: campaign.campaignId,
    details: { retriedCount: failedRows.length },
    req,
  });

  setImmediate(() => {
    processCampaignQueue(campaign._id).catch((err) => console.error('[cert-queue] Retry error:', err));
  });

  return { campaignId: String(campaign._id), retriedCount: failedRows.length };
}

async function resendSingleDistribution(distributionId, { confirmResend } = {}, admin, req) {
  if (!confirmResend) {
    throw new AppError(400, 'Explicit confirmation is required before resending an already issued certificate.');
  }
  const dist = await CertificateDistribution.findById(distributionId);
  if (!dist) throw new AppError(404, 'Certificate distribution record not found.');

  // Load matching template (prefer active template if sha matches, otherwise check active template)
  const template = await getActiveTemplate({ includeBuffer: true });
  const templateBuf = extractTemplateBuffer(template);
  if (!template || !templateBuf) {
    throw new AppError(404, 'Original certificate PDF template is not available for generating this PDF.');
  }
  if (template.sha256 !== dist.templateSha256) {
    throw new AppError(
      409,
      'The currently uploaded template differs from the PDF originally distributed for this entry.'
    );
  }

  await CertificateDistribution.updateOne(
    { _id: dist._id },
    {
      $set: { status: 'sending', lastAttemptAt: new Date(), lockedAt: new Date() },
      $inc: { attempts: 1, ...(dist.status === 'sent' ? { resendCount: 1 } : {}) },
    }
  );

  try {
    const pdfBuffer = await personalizeCertificatePdf({
      templateBuffer: templateBuf,
      fields: dist.fieldsConfig || template.fields,
      participant: dist.snapshot,
    });
    const mail = personalizedCertificateEmail({
      studentName: dist.snapshot.studentName,
      college: dist.snapshot.college,
      eventName: dist.snapshot.eventName,
    });

    await sendMail({
      to: dist.snapshot.email,
      ...mail,
      attachments: [{ filename: dist.generatedFilename, content: pdfBuffer, contentType: 'application/pdf' }],
    });

    const updated = await CertificateDistribution.findByIdAndUpdate(
      dist._id,
      { $set: { status: 'sent', sentAt: new Date(), failureReason: '' }, $unset: { lockedAt: '' } },
      { new: true }
    );

    await refreshCampaignCounters(dist.campaign);
    await logAdminAction({
      admin,
      action: 'CERTIFICATE_DISTRIBUTION_RESENT',
      targetType: 'CertificateDistribution',
      targetId: dist.distributionId,
      details: { email: dist.snapshot.email, studentName: dist.snapshot.studentName, resendCount: updated.resendCount },
      req,
    });

    return { distribution: updated, sent: true };
  } catch (err) {
    const updated = await CertificateDistribution.findByIdAndUpdate(
      dist._id,
      { $set: { status: 'failed', failureReason: String(err.message).slice(0, 280) }, $unset: { lockedAt: '' } },
      { new: true }
    );
    await refreshCampaignCounters(dist.campaign);
    return { distribution: updated, sent: false, error: err.message };
  }
}

async function getDistributionDownloadPdf(distributionId) {
  const dist = await CertificateDistribution.findById(distributionId);
  if (!dist) throw new AppError(404, 'Certificate record not found.');

  const template = await getActiveTemplate({ includeBuffer: true });
  const templateBuf = extractTemplateBuffer(template);
  if (!template || !templateBuf) {
    throw new AppError(404, 'Certificate PDF template is not available.');
  }

  const pdfBuffer = await personalizeCertificatePdf({
    templateBuffer: templateBuf,
    fields: dist.fieldsConfig || template.fields,
    participant: dist.snapshot,
  });

  return {
    dist,
    pdfBuffer,
    filename: dist.generatedFilename,
  };
}

async function getLiveStatus() {
  const [template, latestCampaign, quota] = await Promise.all([
    getActiveTemplate({ includeBuffer: false }),
    CertificateCampaign.findOne({}).sort({ createdAt: -1 }).lean(),
    getQuotaUsage(),
  ]);

  if (latestCampaign) {
    await refreshCampaignCounters(latestCampaign._id);
  }
  const freshCampaign = latestCampaign ? await CertificateCampaign.findById(latestCampaign._id).lean() : null;

  return {
    provider: getEmailProviderProfile(),
    quota,
    template: serializeTemplate(template),
    campaign: freshCampaign
      ? {
          id: String(freshCampaign._id),
          campaignId: freshCampaign.campaignId,
          templateFilename: freshCampaign.templateFilename,
          status: freshCampaign.status,
          batchConfig: freshCampaign.batchConfig,
          counters: freshCampaign.counters,
          pauseReason: freshCampaign.pauseReason,
          resumeAfter: freshCampaign.resumeAfter,
          lastError: freshCampaign.lastError,
          startedAt: freshCampaign.startedAt,
          completedAt: freshCampaign.completedAt,
          isRunningInWorker: runningCampaigns.has(String(freshCampaign._id)),
        }
      : null,
  };
}

async function buildHistoryFilter({ status = 'all', search = '', eventId = '' } = {}) {
  const filter = {};
  if (status && status !== 'all') {
    if (status === 'pending') filter.status = { $in: ['pending', 'generating', 'sending'] };
    else filter.status = status;
  }
  if (eventId) filter.event = eventId;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { 'snapshot.studentName': rx },
      { 'snapshot.email': rx },
      { 'snapshot.college': rx },
      { 'snapshot.eventName': rx },
      { 'snapshot.registrationId': rx },
      { distributionId: rx },
      { generatedFilename: rx },
    ];
  }
  return filter;
}

function serializeHistoryRow(d) {
  return {
    id: String(d._id),
    distributionId: d.distributionId,
    registrationObjectId: String(d.registration),
    registrationId: d.snapshot?.registrationId || '',
    studentName: d.snapshot?.studentName || '',
    college: d.snapshot?.college || '',
    eventName: d.snapshot?.eventName || '',
    email: d.snapshot?.email || '',
    category: d.snapshot?.category || '',
    templateFilename: d.templateFilename,
    generatedFilename: d.generatedFilename,
    generatedAt: d.generatedAt,
    sentAt: d.sentAt,
    status: d.status,
    attempts: d.attempts,
    resendCount: d.resendCount,
    failureReason: d.failureReason || '',
  };
}

async function listDistributionHistory({ status = 'all', search = '', eventId = '', page = 1, limit = 50 } = {}) {
  const filter = await buildHistoryFilter({ status, search, eventId });
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
  const safePage = Math.max(1, Number(page) || 1);

  const [total, items, counts] = await Promise.all([
    CertificateDistribution.countDocuments(filter),
    CertificateDistribution.find(filter)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    Promise.all([
      CertificateDistribution.countDocuments({}),
      CertificateDistribution.countDocuments({ status: 'sent' }),
      CertificateDistribution.countDocuments({ status: 'failed' }),
      CertificateDistribution.countDocuments({ status: { $in: ['pending', 'generating', 'sending'] } }),
    ]),
  ]);

  return {
    total,
    page: safePage,
    pages: Math.max(1, Math.ceil(total / safeLimit)),
    summary: {
      all: counts[0],
      sent: counts[1],
      failed: counts[2],
      pending: counts[3],
    },
    items: items.map(serializeHistoryRow),
  };
}

function csvCell(v) {
  const s = String(v ?? '').replace(/\r?\n/g, ' ');
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function exportDistributionHistoryCsv({ status = 'all', search = '', eventId = '' } = {}) {
  const filter = await buildHistoryFilter({ status, search, eventId });
  const rawRows = await CertificateDistribution.find(filter).sort({ createdAt: -1 }).lean();
  const allRows = rawRows.map(serializeHistoryRow);

  const headers = [
    'Distribution ID',
    'Registration ID',
    'Participant Name',
    'College Name',
    'Event Name',
    'Category',
    'Registered Email',
    'Template Filename',
    'Generated Certificate Filename',
    'Generation Date',
    'Sent Date',
    'Delivery Status',
    'Attempts',
    'Resend Count',
    'Failure Reason',
  ];

  const lines = [headers.map(csvCell).join(',')];
  for (const r of allRows) {
    lines.push(
      [
        r.distributionId,
        r.registrationId,
        r.studentName,
        r.college,
        r.eventName,
        r.category,
        r.email,
        r.templateFilename,
        r.generatedFilename,
        r.generatedAt ? new Date(r.generatedAt).toISOString() : '',
        r.sentAt ? new Date(r.sentAt).toISOString() : '',
        r.status,
        r.attempts,
        r.resendCount,
        r.failureReason,
      ]
        .map(csvCell)
        .join(',')
    );
  }

  return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
}

/**
 * Called at server boot to resume any interrupted or paused certificate campaigns automatically.
 */
async function recoverCertificateCampaigns() {
  const pendingCampaigns = await CertificateCampaign.find({
    status: { $in: ['Processing', 'Sending', 'Paused – Daily Limit Reached'] },
  }).lean();

  for (const c of pendingCampaigns) {
    if (c.status === 'Paused – Daily Limit Reached' && c.resumeAfter && new Date(c.resumeAfter).getTime() > Date.now()) {
      scheduleCampaignResume(c._id, c.resumeAfter);
    } else {
      setImmediate(() => {
        processCampaignQueue(c._id).catch((err) => console.error('[cert-queue] Recovery error:', err.message));
      });
    }
  }

  if (!quotaMonitorStarted) {
    quotaMonitorStarted = true;
    const interval = setInterval(() => {
      CertificateCampaign.find({
        status: 'Paused – Daily Limit Reached',
        resumeAfter: { $lte: new Date() },
      })
        .select('_id')
        .lean()
        .then((due) => {
          due.forEach((c) => {
            processCampaignQueue(c._id).catch(() => {});
          });
        })
        .catch(() => {});
    }, 60000);
    if (typeof interval.unref === 'function') interval.unref();
  }
}

async function getActiveTemplateBuffer() {
  const doc = await getActiveTemplate({ includeBuffer: true });
  if (!doc) return null;
  const pdfBuffer = extractTemplateBuffer(doc);
  return { template: doc, pdfBuffer };
}

module.exports = {
  getEmailProviderProfile,
  getActiveTemplate,
  getActiveTemplateBuffer,
  serializeTemplate,
  saveUploadedTemplate,
  updateTemplateFields,
  removeActiveTemplate,
  getRecipientOverview,
  generateSamplePdf,
  sendTestCertificateEmail,
  startBulkDistribution,
  retryFailedDistributions,
  resendSingleDistribution,
  getDistributionDownloadPdf,
  getLiveStatus,
  listDistributionHistory,
  exportDistributionHistoryCsv,
  recoverCertificateCampaigns,
  processCampaignQueue,
};
