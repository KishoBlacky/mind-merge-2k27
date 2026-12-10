/**
 * End-to-end automated payment verification, manual review, webhook, email reliability and admin workflow tests.
 * Covers all 12 scenarios in the specification against real Express + Mongoose + local HTTP verifier + local SMTP server.
 */
const os = require('os');
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-'.padEnd(48, 'x');
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = '2526';
process.env.SMTP_SECURE = 'false';
process.env.SMTP_ALLOW_INSECURE = 'true';
process.env.SMTP_USER = 'user';
process.env.SMTP_PASS = 'pass';
process.env.EMAIL_FROM = 'Mind Merge 2K27 <noreply@test.local>';
process.env.UPI_ID = 'kishore.t.elangovan@oksbi';
process.env.PAYMENT_ENABLED = 'true';
process.env.MAX_UPLOAD_MB = '1';
process.env.PAYMENT_WEBHOOK_SECRET = 'webhook-test-secret-key';
process.env.ADMIN_NOTIFY_EMAIL = 'notify-admin@test.local';
const testUploadDir = path.join(os.tmpdir(), `mm_test_uploads_${Date.now()}`);
process.env.UPLOAD_DIR = testUploadDir;

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { SMTPServer } = require('smtp-server');
const { simpleParser } = require('mailparser');

const jwt = require('jsonwebtoken');
const { connectDB } = require('../src/config/db');
const { ensureInitialAdmin } = require('../src/services/adminBootstrap');
const { createApp } = require('../src/app');
const S = require('../src/config/symposium');
const { Event, AdminUser, Student, Payment, Registration, AdminAuditLog } = require('../src/models');

const VALID_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);
const VALID_JPG = Buffer.from('ffd8ffe000104a46494600010101004800480000ffd9', 'hex');
const CORRUPTED_IMG = Buffer.from('4d5a90000300000004000000ffff0000', 'hex');

const inbox = [];
let verifierHandler = () => ({ status: 'INCONCLUSIVE' });
let smtpShouldFail = false;

let mongod;
let smtp;
let verifierServer;
let verifierUrl;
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
        if (smtpShouldFail) {
          stream.resume();
          return cb(new Error('Simulated SMTP outage'));
        }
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

function startVerifier() {
  return new Promise((resolve) => {
    verifierServer = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          const payload = JSON.parse(body || '{}');
          const out = verifierHandler(payload);
          if (out && out.httpStatus && out.httpStatus >= 500) {
            res.writeHead(out.httpStatus, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({ message: 'Service error' }));
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(out));
        } catch (err) {
          res.writeHead(500);
          res.end(err.message);
        }
      });
    });
    verifierServer.listen(0, '127.0.0.1', () => {
      verifierUrl = `http://127.0.0.1:${verifierServer.address().port}/verify`;
      resolve();
    });
  });
}
const stopVerifier = () => new Promise((r) => verifierServer.close(r));

async function api(pathStr, { method = 'GET', body, formData, token, raw, headers: extraHeaders = {} } = {}) {
  const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extraHeaders };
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

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const mkStudent = (n, overrides = {}) => ({
  name: `Participant ${LETTERS[n % LETTERS.length]}`,
  rollNumber: `24MM00${n}`,
  mobileNumber: `98765432${String(n).padStart(2, '0')}`.slice(0, 10),
  college: 'Nandha Engineering College',
  department: 'MBA',
  yearOfStudy: '1st Year',
  email: `student${n}@example.com`,
  level: 'UG',
  events: ['business-quiz'],
  transactionRef: `UTRTEST0000${n}`,
  ...overrides,
});

before(async () => {
  await Promise.all([startSmtp(), startVerifier()]);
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
  await Promise.all([stopSmtp(), stopVerifier()]);
  await fs.promises.rm(testUploadDir, { recursive: true, force: true }).catch(() => {});
});

test('public config exposes UG/PG QR images and flyer fees without PENDING status', async () => {
  const health = await api('/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.success, true);
  assert.equal(health.body.server, 'running');
  assert.equal(health.body.database, 'connected');

  const cfg = await api('/public/config');
  assert.equal(cfg.status, 200);
  assert.deepEqual(cfg.body.fees.online, { UG: 100, PG: 150 });
  assert.equal(cfg.body.payment.qrImages.UG, '/qr/ug-payment-qr.jpg');
  assert.equal(cfg.body.payment.qrImages.PG, '/qr/pg-payment-qr.jpg');
  assert.equal(cfg.body.payment.upiId, 'kishore.t.elangovan@oksbi');
});

test('TEST 1 & TEST 2: UG ₹100 and PG ₹150 verified SUCCESS -> APPROVED + Approval Email', async () => {
  process.env.PAYMENT_VERIFICATION_API_URL = verifierUrl;
  verifierHandler = ({ transactionId, expectedAmount }) => ({
    exists: true,
    status: 'SUCCESS',
    transactionId,
    amount: expectedAmount,
    source: 'BANK_UPI_API',
  });

  const beforeMail = inbox.length;
  const rUg = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(1, { level: 'UG', events: ['business-quiz', 'ipl-auction'], transactionRef: 'UG100SUCCESS01' })),
  });
  assert.equal(rUg.status, 201, JSON.stringify(rUg.body));
  assert.equal(rUg.body.payment.status, 'APPROVED');
  assert.equal(rUg.body.payment.amount, 100);
  assert.match(rUg.body.payment.receiptNumber, /^MM27-RCP-[A-Z0-9]{8}$/);

  const rPg = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(2, { level: 'PG', events: ['best-ceo'], transactionRef: 'PG150SUCCESS02' }), {
      buffer: VALID_JPG,
      name: 'pg.jpg',
      type: 'image/jpeg',
    }),
  });
  assert.equal(rPg.status, 201, JSON.stringify(rPg.body));
  assert.equal(rPg.body.payment.status, 'APPROVED');
  assert.equal(rPg.body.payment.amount, 150);
  assert.match(rPg.body.payment.receiptNumber, /^MM27-RCP-[A-Z0-9]{8}$/);
  assert.notEqual(rUg.body.payment.receiptNumber, rPg.body.payment.receiptNumber);

  const mails = inbox.slice(beforeMail);
  const ugMail = mails.find((m) => m.to.value[0].address === 'student1@example.com');
  const pgMail = mails.find((m) => m.to.value[0].address === 'student2@example.com');
  assert.equal(ugMail.subject, 'Mind Merge 2K27 | Registration Confirmed – Payment Receipt');
  assert.match(ugMail.text, /Payment Status: SUCCESSFUL \(APPROVED\)/);
  assert.match(ugMail.text, /Amount Paid: ₹100/);
  assert.match(ugMail.text, new RegExp(rUg.body.payment.receiptNumber));
  const ugPdfAtt = ugMail.attachments.find((a) => a.contentType === 'application/pdf');
  assert.ok(ugPdfAtt, 'UG confirmation email must include PDF receipt attachment');
  assert.equal(ugPdfAtt.content.subarray(0, 5).toString('utf8'), '%PDF-');

  assert.equal(pgMail.subject, 'Mind Merge 2K27 | Registration Confirmed – Payment Receipt');
  assert.match(pgMail.text, /Amount Paid: ₹150/);
  assert.match(pgMail.text, new RegExp(rPg.body.payment.receiptNumber));
  const pgPdfAtt = pgMail.attachments.find((a) => a.contentType === 'application/pdf');
  assert.ok(pgPdfAtt, 'PG confirmation email must include PDF receipt attachment');
  assert.equal(pgPdfAtt.content.subarray(0, 5).toString('utf8'), '%PDF-');

  const statusRes = await api('/public/payment-status', {
    method: 'POST',
    body: { registrationId: rUg.body.registrations[0].registrationId, email: 'student1@example.com' },
  });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.body.payment.status, 'APPROVED');
  assert.equal(statusRes.body.payment.receiptNumber, rUg.body.payment.receiptNumber);
});

test('TEST 3 & TEST 4: Amount mismatch (UG ₹150 / PG ₹100) -> REJECTED + Incorrect Amount Email', async () => {
  process.env.PAYMENT_VERIFICATION_API_URL = verifierUrl;
  verifierHandler = ({ transactionId, category }) => ({
    exists: true,
    status: 'SUCCESS',
    transactionId,
    amount: category === 'UG' ? 150 : 100,
    source: 'BANK_UPI_API',
  });

  const beforeMail = inbox.length;
  const rUgWrong = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(3, { level: 'UG', events: ['business-quiz'], transactionRef: 'UGWRONG150UTR3' })),
  });
  assert.equal(rUgWrong.status, 201);
  assert.equal(rUgWrong.body.payment.status, 'REJECTED');
  assert.match(rUgWrong.body.payment.rejectionReason, /Expected ₹100.*₹150/);

  const rPgWrong = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(4, { level: 'PG', events: ['best-ceo'], transactionRef: 'PGWRONG100UTR4' })),
  });
  assert.equal(rPgWrong.status, 201);
  assert.equal(rPgWrong.body.payment.status, 'REJECTED');
  assert.match(rPgWrong.body.payment.rejectionReason, /Expected ₹150.*₹100/);

  const mails = inbox.slice(beforeMail);
  const m3 = mails.find((m) => m.to.value[0].address === 'student3@example.com');
  const m4 = mails.find((m) => m.to.value[0].address === 'student4@example.com');
  assert.equal(m3.subject, 'Mind Merge 2K27 – Payment Verification Unsuccessful');
  assert.match(m3.text, /Registration Status: REJECTED/);
  assert.match(m3.text, /Expected ₹100/);
  assert.equal(m4.subject, 'Mind Merge 2K27 – Payment Verification Unsuccessful');
  assert.match(m4.text, /Expected ₹150/);
});

test('TEST 5: Duplicate UTR is blocked', async () => {
  const rDup = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(5, { transactionRef: 'UG100SUCCESS01' })),
  });
  assert.equal(rDup.status, 409);
  assert.match(rDup.body.message, /already been used/i);
});

test('TEST 6 & TEST 7: Invalid UTR and failed transaction -> REJECTED + Rejection Email; inconclusive -> MANUAL REVIEW', async () => {
  process.env.PAYMENT_VERIFICATION_API_URL = verifierUrl;

  verifierHandler = () => ({ exists: false, status: 'INVALID', reason: 'UTR does not exist in bank records.' });
  const rInv = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(6, { transactionRef: 'INVALIDUTR0006' })),
  });
  assert.equal(rInv.status, 201);
  assert.equal(rInv.body.payment.status, 'REJECTED');
  assert.match(rInv.body.payment.rejectionReason, /does not exist/i);

  verifierHandler = () => ({ exists: true, status: 'FAILED', reason: 'Transaction failed at remitter bank.' });
  const rFail = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(7, { transactionRef: 'FAILEDUTR00007' })),
  });
  assert.equal(rFail.status, 201);
  assert.equal(rFail.body.payment.status, 'REJECTED');
  assert.match(rFail.body.payment.rejectionReason, /failed/i);

  // Inconclusive response must NOT auto-reject
  verifierHandler = () => ({ exists: true, status: 'INCONCLUSIVE' });
  const rInc = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(8, { transactionRef: 'INCONCUTR00008' })),
  });
  assert.equal(rInc.status, 201);
  assert.equal(rInc.body.payment.status, 'RECEIVED');
  const pDoc = await Payment.findById(rInc.body.payment.id);
  assert.equal(pDoc.status, 'MANUAL REVIEW');
});

test('TEST 8: Corrupted screenshot rejected with 400; OCR/UTR conflict routes to MANUAL REVIEW', async () => {
  const rBadFile = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(9, { transactionRef: 'BADFILEUTR0009' }), {
      buffer: CORRUPTED_IMG,
      name: 'corrupted.png',
      type: 'image/png',
    }),
  });
  assert.equal(rBadFile.status, 400);

  process.env.PAYMENT_VERIFICATION_API_URL = verifierUrl;
  verifierHandler = ({ transactionId }) => ({
    exists: true,
    status: 'SUCCESS',
    transactionId,
    amount: 100,
    ocrDetails: { extractedUtr: 'DIFFERENTUTR999', extractedAmount: 100 },
  });
  const rConflict = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(10, { transactionRef: 'CONFLICTUTR010' })),
  });
  assert.equal(rConflict.status, 201);
  assert.equal(rConflict.body.payment.status, 'RECEIVED');
  const pConflict = await Payment.findById(rConflict.body.payment.id);
  assert.equal(pConflict.status, 'MANUAL REVIEW');
});

let manualPaymentA;
let manualRegA;
let manualPaymentB;
let manualRegB;

test('TEST 9: Verification service unavailable -> MANUAL REVIEW + Template 3 Email + Admin Alert', async () => {
  process.env.PAYMENT_VERIFICATION_API_URL = verifierUrl;
  verifierHandler = () => ({ httpStatus: 503 });

  const beforeMail = inbox.length;
  const rA = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(11, { level: 'UG', events: ['business-quiz'], transactionRef: 'MANUALUTR00011' })),
  });
  assert.equal(rA.status, 201);
  assert.equal(rA.body.payment.status, 'RECEIVED');
  assert.equal(JSON.stringify(rA.body).includes('PAYMENT VERIFICATION PENDING'), false);
  assert.equal(JSON.stringify(rA.body).includes('MANUAL REVIEW'), false);
  manualPaymentA = rA.body.payment.id;
  manualRegA = rA.body.registrations[0].registrationId;

  // Unconfigured verifier also routes cleanly to MANUAL REVIEW
  delete process.env.PAYMENT_VERIFICATION_API_URL;
  const rB = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(12, { level: 'PG', events: ['best-ceo'], transactionRef: 'MANUALUTR00012' })),
  });
  assert.equal(rB.status, 201);
  manualPaymentB = rB.body.payment.id;
  manualRegB = rB.body.registrations[0].registrationId;

  const mails = inbox.slice(beforeMail);
  const studMail = mails.find((m) => m.to.value[0].address === 'student11@example.com');
  const adminAlert = mails.find((m) => m.to.value[0].address === 'notify-admin@test.local');
  assert.equal(studMail.subject, 'Mind Merge 2K27 – Payment Details Received');
  assert.match(studMail.text, /needs to review the submitted transaction details/);
  assert.ok(adminAlert, 'Admin notification sent for manual review');

  const pDoc = await Payment.findById(manualPaymentA);
  assert.equal(pDoc.status, 'MANUAL REVIEW');
});

test('TEST 10 & TEST 11: Admin approves & rejects MANUAL REVIEW payments + Emails + Audit logs', async () => {
  assert.equal((await api(`/admin/payments/${manualPaymentA}/approve`, { method: 'POST' })).status, 401);

  const login = await api('/admin/auth/login', { method: 'POST', body: { email: 'admin@test.local', password: 'Str0ngPassword!' } });
  assert.equal(login.status, 200);
  adminToken = login.body.token;
  coordToken = (await api('/admin/auth/login', { method: 'POST', body: { email: 'coord@test.local', password: 'Str0ngPassword!' } })).body.token;
  assert.ok(coordToken);

  const shotRes = await api(`/admin/payments/${manualPaymentA}/screenshot`, { token: adminToken, raw: true });
  assert.equal(shotRes.status, 200);

  // TEST 10: Admin approves -> generates unique receipt, sends email with PDF attachment, enables admin PDF download
  const unapprovedPdf = await api(`/admin/payments/${manualPaymentA}/receipt/download`, { token: adminToken, raw: true });
  assert.equal(unapprovedPdf.status, 409);

  const beforeApprove = inbox.length;
  const appRes = await api(`/admin/payments/${manualPaymentA}/approve`, { method: 'POST', token: adminToken });
  assert.equal(appRes.status, 200);
  assert.equal(appRes.body.payment.status, 'APPROVED');
  assert.ok(appRes.body.payment.approvedAt);
  const recNum = appRes.body.payment.receipt?.receiptNumber;
  assert.match(recNum, /^MM27-RCP-[A-Z0-9]{8}$/);

  const appMail = inbox.slice(beforeApprove).find((m) => m.to.value[0].address === 'student11@example.com');
  assert.equal(appMail.subject, 'Mind Merge 2K27 | Registration Confirmed – Payment Receipt');
  const pdfAtt = appMail.attachments.find((a) => a.contentType === 'application/pdf');
  assert.ok(pdfAtt, 'Admin approval email must attach PDF receipt');
  assert.equal(pdfAtt.content.subarray(0, 5).toString('utf8'), '%PDF-');

  const pdfRes = await api(`/admin/payments/${manualPaymentA}/receipt/download`, { token: adminToken, raw: true });
  assert.equal(pdfRes.status, 200);
  assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
  const { ensureReceiptForApprovedPayment } = require('../src/services/receiptService');
  const repeat = await ensureReceiptForApprovedPayment(manualPaymentA);
  assert.equal(repeat.created, false);
  assert.equal(repeat.receipt.receiptNumber, recNum);

  // Duplicate approval blocked
  assert.equal((await api(`/admin/payments/${manualPaymentA}/approve`, { method: 'POST', token: adminToken })).status, 409);

  // TEST 11: Rejection requires reason, then sends exact reason email
  assert.equal((await api(`/admin/payments/${manualPaymentB}/reject`, { method: 'POST', token: adminToken, body: { reason: '' } })).status, 400);
  const beforeReject = inbox.length;
  const rejRes = await api(`/admin/payments/${manualPaymentB}/reject`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'UTR not found in bank reconciliation sheet.' },
  });
  assert.equal(rejRes.status, 200);
  assert.equal(rejRes.body.payment.status, 'REJECTED');
  assert.equal(rejRes.body.payment.rejectionReason, 'UTR not found in bank reconciliation sheet.');
  const rejMail = inbox.slice(beforeReject).find((m) => m.to.value[0].address === 'student12@example.com');
  assert.equal(rejMail.subject, 'Mind Merge 2K27 – Payment Verification Unsuccessful');
  assert.match(rejMail.text, /UTR not found in bank reconciliation sheet\./);

  const stB = await api('/public/payment-status', {
    method: 'POST',
    body: { registrationId: manualRegB, email: 'student12@example.com' },
  });
  assert.equal(stB.body.payment.status, 'REJECTED');
  assert.equal(stB.body.payment.rejectionReason, 'UTR not found in bank reconciliation sheet.');
  assert.ok(manualRegA);
});

test('TEST 12: Email failure keeps decision intact and admin retry succeeds', async () => {
  delete process.env.PAYMENT_VERIFICATION_API_URL;
  const r = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(13, { level: 'UG', events: ['business-quiz'], transactionRef: 'RETRYUTR000013' })),
  });
  assert.equal(r.status, 201);
  const pid = r.body.payment.id;

  // Simulate SMTP outage during admin approval -> receipt must still be retained!
  smtpShouldFail = true;
  const appRes = await api(`/admin/payments/${pid}/approve`, { method: 'POST', token: adminToken });
  assert.equal(appRes.status, 200);
  assert.equal(appRes.body.payment.status, 'APPROVED', 'Approval must remain intact even if email fails');
  assert.equal(appRes.body.payment.emailNotification.status, 'failed');
  assert.equal(appRes.body.email.sent, false);
  const retainedReceipt = appRes.body.payment.receipt?.receiptNumber;
  assert.match(retainedReceipt, /^MM27-RCP-[A-Z0-9]{8}$/);

  // Restore SMTP and retry via admin endpoint -> uses retained receipt + attaches PDF
  smtpShouldFail = false;
  const beforeRetry = inbox.length;
  const retryRes = await api(`/admin/payments/${pid}/retry-email`, { method: 'POST', token: adminToken });
  assert.equal(retryRes.status, 200);
  assert.equal(retryRes.body.email.sent, true);
  assert.equal(retryRes.body.payment.emailNotification.status, 'sent');
  assert.equal(retryRes.body.payment.emailNotification.retryCount, 1);
  assert.equal(retryRes.body.payment.receipt.receiptNumber, retainedReceipt);

  const retryMail = inbox.slice(beforeRetry).find((m) => m.to.value[0].address === 'student13@example.com');
  assert.equal(retryMail.subject, 'Mind Merge 2K27 | Registration Confirmed – Payment Receipt');
  const retryAtt = retryMail.attachments.find((a) => a.contentType === 'application/pdf');
  assert.ok(retryAtt, 'Resent receipt email must include PDF attachment');
  assert.equal(retryAtt.content.subarray(0, 5).toString('utf8'), '%PDF-');

  // Second retry when already sent does not send duplicate email
  const beforeDupRetry = inbox.length;
  const dupRetryRes = await api(`/admin/payments/${pid}/retry-email`, { method: 'POST', token: adminToken });
  assert.equal(dupRetryRes.status, 200);
  assert.equal(dupRetryRes.body.email.alreadySent, true);
  assert.equal(inbox.length, beforeDupRetry);
});

test('Signed webhook verification, stats, filters and public privacy', async () => {
  delete process.env.PAYMENT_VERIFICATION_API_URL;
  const r = await api('/public/registrations', {
    method: 'POST',
    formData: makeForm(mkStudent(14, { level: 'UG', events: ['business-quiz'], transactionRef: 'WEBHOOKUTR0014' })),
  });
  assert.equal(r.status, 201);

  const bodyObj = { transactionId: 'WEBHOOKUTR0014', status: 'SUCCESS', amount: 100, source: 'SIGNED_WEBHOOK' };
  const rawBody = JSON.stringify(bodyObj);
  const badSig = await api('/webhooks/payment-verification', {
    method: 'POST',
    body: bodyObj,
    headers: { 'x-webhook-signature': 'bad-signature' },
  });
  assert.equal(badSig.status, 401);

  const validSig = crypto.createHmac('sha256', process.env.PAYMENT_WEBHOOK_SECRET).update(rawBody).digest('hex');
  const okHook = await api('/webhooks/payment-verification', {
    method: 'POST',
    body: bodyObj,
    headers: { 'x-webhook-signature': validSig },
  });
  assert.equal(okHook.status, 200);
  assert.equal(okHook.body.status, 'APPROVED');

  const stats = (await api('/admin/stats', { token: adminToken })).body;
  assert.equal(stats.payments.pending, undefined);
  assert.ok(stats.payments.approved >= 4);
  assert.ok(stats.payments.rejected >= 4);
  assert.ok(stats.payments.manualReview >= 2);

  const mrList = await api('/admin/payments?status=MANUAL%20REVIEW', { token: adminToken });
  assert.equal(mrList.status, 200);
  assert.ok(mrList.body.items.every((p) => p.status === 'MANUAL REVIEW'));

  assert.ok((await AdminAuditLog.countDocuments({ action: 'PAYMENT_EMAIL_RETRIED' })) >= 1);
  assert.equal((await api('/public/registrations')).status, 404);
  assert.equal(await Registration.countDocuments({ registrationStatus: 'APPROVED' }) >= 4, true);
});

test('Cloudinary private screenshot upload and authenticated admin streaming', async () => {
  const storedCloudBlobs = new Map();
  const cloudMock = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url.endsWith('/image/upload')) {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const publicId = `mind-merge-2k27/payment-screenshots/pay-${Date.now()}`;
        storedCloudBlobs.set(publicId, VALID_PNG);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ public_id: publicId, version: '1', format: 'png', type: 'private' }));
      });
      return;
    }
    if (req.method === 'GET' && req.url.includes('/image/download')) {
      const u = new URL(req.url, 'http://127.0.0.1');
      const pid = u.searchParams.get('public_id');
      const buf = storedCloudBlobs.get(pid);
      if (!buf) {
        res.writeHead(404);
        return res.end('Not found');
      }
      res.writeHead(200, { 'Content-Type': 'image/png' });
      return res.end(buf);
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((r) => cloudMock.listen(0, '127.0.0.1', r));
  const cloudBase = `http://127.0.0.1:${cloudMock.address().port}`;
  process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
  process.env.CLOUDINARY_API_KEY = 'test-key';
  process.env.CLOUDINARY_API_SECRET = 'test-secret';
  process.env.CLOUDINARY_API_BASE_URL = cloudBase;

  try {
    const r = await api('/public/registrations', {
      method: 'POST',
      formData: makeForm(mkStudent(15, { level: 'UG', events: ['business-quiz'], transactionRef: 'CLOUDUTR000015' })),
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    const pDoc = await Payment.findById(r.body.payment.id);
    assert.equal(pDoc.screenshot.storage, 'cloud');
    assert.equal(pDoc.screenshot.cloudType, 'private');
    assert.ok(pDoc.screenshot.cloudPublicId);

    // Public access blocked; authenticated admin streams bytes cleanly
    assert.equal((await api(`/admin/payments/${pDoc._id}/screenshot`)).status, 401);
    const adminShot = await api(`/admin/payments/${pDoc._id}/screenshot`, { token: adminToken, raw: true });
    assert.equal(adminShot.status, 200);
    assert.equal(adminShot.headers.get('content-type'), 'image/png');
    assert.match(adminShot.headers.get('cache-control'), /no-store/);
    const buf = Buffer.from(await adminShot.arrayBuffer());
    assert.equal(Buffer.compare(buf, VALID_PNG), 0);
  } finally {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    delete process.env.CLOUDINARY_API_BASE_URL;
    await new Promise((r) => cloudMock.close(r));
  }
});

test('Admin authentication: bootstrap, cookie/JWT login, wrong creds, logout revocation, expiry, RBAC and forgot/reset password', async () => {
  // 1. ensureInitialAdmin never overwrites existing admins
  const bootExisting = await ensureInitialAdmin();
  assert.equal(bootExisting.created, false);
  assert.equal(bootExisting.reason, 'existing_admin_present');

  // 2. Unauthenticated dashboard API -> 401; coordinator -> 403 on superadmin event create
  assert.equal((await api('/admin/stats')).status, 401);
  assert.equal((await api('/admin/events', { method: 'POST', token: coordToken, body: { name: 'Forbidden Event', category: 'Common' } })).status, 403);

  // 3. Incorrect password & incorrect email -> 401
  assert.equal((await api('/admin/auth/login', { method: 'POST', body: { email: 'admin@test.local', password: 'WrongPassword1!' } })).status, 401);
  assert.equal((await api('/admin/auth/login', { method: 'POST', body: { email: 'nobody@test.local', password: 'Str0ngPassword!' } })).status, 401);

  // 4. Valid login with Remember Me sets HttpOnly cookie + updates lastLoginAt
  const loginRes = await api('/admin/auth/login', {
    method: 'POST',
    body: { email: 'admin@test.local', password: 'Str0ngPassword!', rememberMe: true },
    raw: true,
  });
  assert.equal(loginRes.status, 200);
  const setCookie = loginRes.headers.get('set-cookie') || '';
  assert.match(setCookie, /mm_admin_session=/);
  assert.match(setCookie, /HttpOnly/i);
  const cookiePair = setCookie.split(';')[0];
  const loginBody = await loginRes.json();
  assert.ok(loginBody.token);
  assert.ok(loginBody.admin.lastLoginAt);
  assert.equal(JSON.stringify(loginBody).includes('passwordHash'), false);

  // 5. Cookie-only request (no Authorization header) accesses dashboard stats including UG/PG collection summary
  const cookieStats = await api('/admin/stats', { headers: { Cookie: cookiePair } });
  assert.equal(cookieStats.status, 200);
  assert.equal(typeof cookieStats.body.payments.ugAmount, 'number');
  assert.equal(typeof cookieStats.body.payments.pgAmount, 'number');

  // 6. Expired JWT session -> 401
  const expiredJwt = jwt.sign(
    { sub: String(loginBody.admin.id), role: 'superadmin', tv: 0 },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '-10s' }
  );
  assert.equal((await api('/admin/stats', { token: expiredJwt })).status, 401);

  // 7. Logout terminates session immediately (tokenVersion incremented -> old token & old cookie rejected)
  const outRes = await api('/admin/auth/logout', { method: 'POST', headers: { Cookie: cookiePair } });
  assert.equal(outRes.status, 200);
  assert.equal((await api('/admin/stats', { token: loginBody.token })).status, 401);
  assert.equal((await api('/admin/stats', { headers: { Cookie: cookiePair } })).status, 401);

  // 8. Forgot password -> email delivered with reset token -> Reset password -> old password fails, new password works
  const mailBefore = inbox.length;
  const forgotOk = await api('/admin/auth/forgot-password', { method: 'POST', body: { email: 'admin@test.local' } });
  assert.equal(forgotOk.status, 200);
  const forgotUnknown = await api('/admin/auth/forgot-password', { method: 'POST', body: { email: 'unknown@test.local' } });
  assert.equal(forgotUnknown.status, 200);

  const resetMail = inbox.slice(mailBefore).find((m) => m.to.value[0].address === 'admin@test.local');
  assert.ok(resetMail, 'Reset email delivered');
  const tokenMatch = /token=([a-f0-9]+)/i.exec(resetMail.text || '');
  assert.ok(tokenMatch && tokenMatch[1], 'Reset token present in email');
  const resetToken = tokenMatch[1];

  const resetRes = await api('/admin/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, newPassword: 'NewStr0ngPassword!' },
  });
  assert.equal(resetRes.status, 200);

  // Reusing consumed token fails
  assert.equal(
    (await api('/admin/auth/reset-password', { method: 'POST', body: { token: resetToken, newPassword: 'AnotherPass123!' } })).status,
    400
  );

  // Old password rejected, new password succeeds
  assert.equal((await api('/admin/auth/login', { method: 'POST', body: { email: 'admin@test.local', password: 'Str0ngPassword!' } })).status, 401);
  const relogin = await api('/admin/auth/login', { method: 'POST', body: { email: 'admin@test.local', password: 'NewStr0ngPassword!' } });
  assert.equal(relogin.status, 200);
  assert.equal(JSON.stringify(relogin.body).includes('resetToken'), false);
});

test('UPI deep link initiation, server-side amount/UPI validation and PENDING_VERIFICATION state', async () => {
  const { env } = require('../src/config/env');
  const prevUpi = env.upi.id;
  const prevPayee = env.upi.payeeName;
  env.upi.id = 'dharshanakumar18-1@okaxis';
  env.upi.payeeName = 'Mind Merge 2K27';

  try {
    const ugIntent = await api('/public/payment/initiate', { method: 'POST', body: { level: 'UG' } });
    assert.equal(ugIntent.status, 200);
    assert.equal(ugIntent.body.amount, 100);
    assert.equal(ugIntent.body.currency, 'INR');
    assert.equal(ugIntent.body.merchantUpiId, 'dharshanakumar18-1@okaxis');
    assert.match(ugIntent.body.registrationId, /^MM27-[A-Z0-9]{8}$/);
    const ugExpectedTr = ugIntent.body.registrationId.replace(/[^A-Z0-9]/g, '');
    assert.equal(ugIntent.body.transactionRef, ugExpectedTr);
    assert.equal(
      ugIntent.body.upiUri,
      `upi://pay?pa=dharshanakumar18-1@okaxis&pn=Mind%20Merge%202K27&am=100&cu=INR&tn=UG%20Event%20Registration%20${ugIntent.body.registrationId}&tr=${ugExpectedTr}`
    );

    const pgIntent = await api('/public/payment/initiate', { method: 'POST', body: { level: 'PG' } });
    assert.equal(pgIntent.status, 200);
    assert.equal(pgIntent.body.amount, 150);
    assert.equal(pgIntent.body.merchantUpiId, 'dharshanakumar18-1@okaxis');
    assert.match(pgIntent.body.registrationId, /^MM27-[A-Z0-9]{8}$/);
    const pgExpectedTr = pgIntent.body.registrationId.replace(/[^A-Z0-9]/g, '');
    assert.equal(pgIntent.body.transactionRef, pgExpectedTr);
    assert.equal(
      pgIntent.body.upiUri,
      `upi://pay?pa=dharshanakumar18-1@okaxis&pn=Mind%20Merge%202K27&am=150&cu=INR&tn=PG%20Event%20Registration%20${pgIntent.body.registrationId}&tr=${pgExpectedTr}`
    );

    // Reject tampered payment amount on registration submit
    const fdTamperAmt = makeForm(mkStudent(88, { level: 'UG', events: ['business-quiz'], transactionRef: 'TAMPERAMT88' }));
    fdTamperAmt.append('paymentAmount', '10');
    fdTamperAmt.append('merchantUpiId', 'dharshanakumar18-1@okaxis');
    const badAmtRes = await api('/public/registrations', { method: 'POST', formData: fdTamperAmt });
    assert.equal(badAmtRes.status, 400);
    assert.match(badAmtRes.body.message, /amount mismatch/i);

    // Reject tampered merchant UPI ID
    const fdTamperUpi = makeForm(mkStudent(89, { level: 'PG', events: ['best-ceo'], transactionRef: 'TAMPERUPI89' }));
    fdTamperUpi.append('paymentAmount', '150');
    fdTamperUpi.append('merchantUpiId', 'fake.merchant@okicici');
    const badUpiRes = await api('/public/registrations', { method: 'POST', formData: fdTamperUpi });
    assert.equal(badUpiRes.status, 400);
    assert.match(badUpiRes.body.message, /merchant upi/i);

    // Valid PG submission stores pre-allocated registrationId, merchantUpiId, eventNames and PENDING_VERIFICATION without auto-approving
    delete process.env.PAYMENT_VERIFICATION_API_URL;
    const fdValidPg = makeForm(mkStudent(90, { level: 'PG', events: ['best-ceo'], transactionRef: 'VALIDPG15090' }));
    fdValidPg.append('paymentAmount', '150');
    fdValidPg.append('merchantUpiId', 'dharshanakumar18-1@okaxis');
    fdValidPg.append('registrationRef', pgIntent.body.registrationId);
    const validRes = await api('/public/registrations', { method: 'POST', formData: fdValidPg });
    assert.equal(validRes.status, 201);
    assert.equal(validRes.body.payment.amount, 150);
    assert.equal(validRes.body.payment.merchantUpiId, 'dharshanakumar18-1@okaxis');
    assert.equal(validRes.body.payment.paymentStatus, 'PENDING_VERIFICATION');
    assert.equal(validRes.body.payment.status, 'RECEIVED');
    assert.equal(validRes.body.registrations[0].registrationId, pgIntent.body.registrationId);

    const storedPayment = await Payment.findById(validRes.body.payment.id);
    assert.equal(storedPayment.merchantUpiId, 'dharshanakumar18-1@okaxis');
    assert.equal(storedPayment.paymentStatus, 'PENDING_VERIFICATION');
    assert.deepEqual(storedPayment.eventNames, ['Best CEO']);
    assert.equal(storedPayment.registrationIds[0], pgIntent.body.registrationId);
  } finally {
    env.upi.id = prevUpi;
    env.upi.payeeName = prevPayee;
  }
});

test('Certificate template upload, personalization with pdf-lib, test email, batch distribution, duplicate prevention, failed retry & CSV export', async () => {
  const { PDFDocument } = require('pdf-lib');
  const { CertificateCampaign, CertificateDistribution } = require('../src/models');

  // Re-login as admin with updated password from auth test so adminToken is guaranteed fresh
  const loginRes = await api('/admin/auth/login', {
    method: 'POST',
    body: { email: 'admin@test.local', password: 'NewStr0ngPassword!' },
  });
  assert.equal(loginRes.status, 200);
  const token = loginRes.body.token;

  // Build a real blank A4 Landscape PDF template (841.89 x 595.28)
  const blankDoc = await PDFDocument.create();
  const page = blankDoc.addPage([841.89, 595.28]);
  page.drawText('MIND MERGE 2K27 CERTIFICATE TEMPLATE', { x: 200, y: 500, size: 18 });
  const sampleTemplateBytes = Buffer.from(await blankDoc.save());

  // 1. Reject invalid non-PDF upload
  const badFd = new FormData();
  badFd.append('certificatePdf', new Blob([Buffer.from('not-a-pdf')], { type: 'image/png' }), 'fake.png');
  const badUpload = await api('/admin/certificates-manager/template/upload', { method: 'POST', formData: badFd, token });
  assert.equal(badUpload.status, 400);

  // 2. Upload valid certificate PDF template
  const pdfFd = new FormData();
  pdfFd.append('certificatePdf', new Blob([sampleTemplateBytes], { type: 'application/pdf' }), 'NBS-Certificate-Template.pdf');
  const goodUpload = await api('/admin/certificates-manager/template/upload', { method: 'POST', formData: pdfFd, token });
  assert.equal(goodUpload.status, 201);
  assert.equal(goodUpload.body.template.originalFilename, 'NBS-Certificate-Template.pdf');
  assert.equal(goodUpload.body.template.pageWidth, 841.89);
  assert.equal(goodUpload.body.template.pageHeight, 595.28);

  // 3. Configure field positions
  const fieldsCfg = {
    studentName: { xPct: 45, yPct: 43, maxWidthPct: 44, fontSize: 18, minFontSize: 10, fontFamily: 'timesBold', align: 'center', color: '#111827', uppercase: false },
    college: { xPct: 12, yPct: 49, maxWidthPct: 76, fontSize: 15, minFontSize: 9, fontFamily: 'timesBold', align: 'center', color: '#1e3a8a', uppercase: false },
    eventName: { xPct: 41, yPct: 54.5, maxWidthPct: 48, fontSize: 16, minFontSize: 10, fontFamily: 'timesBold', align: 'center', color: '#111827', uppercase: false },
  };
  const cfgRes = await api('/admin/certificates-manager/template/config', {
    method: 'PUT',
    body: { fields: fieldsCfg },
    token,
  });
  assert.equal(cfgRes.status, 200);
  assert.equal(cfgRes.body.template.fields.college.color, '#1e3a8a');

  // 4. Identify eligible participants (approved registrations exist from earlier tests; rejected ones must be excluded)
  const recRes = await api('/admin/certificates-manager/recipients', { token });
  assert.equal(recRes.status, 200);
  assert.ok(recRes.body.summary.eligibleParticipants >= 2, 'Should have approved eligible participants from earlier tests');
  assert.ok(recRes.body.summary.excludedParticipants >= 1, 'Rejected/unapproved registrations should be excluded');
  const rejectedRow = recRes.body.recipients.find((r) => !r.eligible);
  assert.ok(rejectedRow, 'Rejected participant should carry eligible=false');
  const firstEligible = recRes.body.recipients.find((r) => r.eligible);
  assert.ok(firstEligible);

  // 5. Generate personalized sample PDF and check dimensions + PDF validity
  const samplePdfRes = await api('/admin/certificates-manager/preview-sample', {
    method: 'POST',
    body: { registrationId: firstEligible.registrationObjectId },
    token,
    raw: true,
  });
  assert.equal(samplePdfRes.status, 200);
  const sampleBuf = Buffer.from(await samplePdfRes.arrayBuffer());
  assert.ok(sampleBuf.slice(0, 5).toString() === '%PDF-');
  const loadedSample = await PDFDocument.load(sampleBuf);
  assert.equal(loadedSample.getPageCount(), 1);
  assert.equal(Math.round(loadedSample.getPage(0).getSize().width), 842);

  // 6. Send test email and inspect exact subject, body & PDF attachment
  const certEmailsBeforeTest = inbox.filter((m) => m.subject === 'Your Mind Merge 2K27 Participation Certificate').length;
  const testMailRes = await api('/admin/certificates-manager/test-email', {
    method: 'POST',
    body: { toEmail: 'qa-verifier@test.local', registrationId: firstEligible.registrationObjectId },
    token,
  });
  assert.equal(testMailRes.status, 200);
  assert.equal(testMailRes.body.sent, true);
  const certEmailsAfterTest = inbox.filter((m) => m.subject === 'Your Mind Merge 2K27 Participation Certificate');
  assert.equal(certEmailsAfterTest.length, certEmailsBeforeTest + 1);
  const testMsg = certEmailsAfterTest[certEmailsAfterTest.length - 1];
  assert.equal(testMsg.to.text, 'qa-verifier@test.local');
  assert.equal(testMsg.subject, 'Your Mind Merge 2K27 Participation Certificate');
  assert.ok(testMsg.text.includes('Nandha Business School'));
  assert.ok(testMsg.attachments.some((a) => a.contentType === 'application/pdf' && a.size > 500));

  // 7. Start bulk distribution for UG eligible recipients only (to keep batch fast and scoped)
  const certEmailsBeforeBulk = certEmailsAfterTest.length;
  const ugEligible = recRes.body.recipients.filter((r) => r.eligible && r.level === 'UG');
  assert.ok(ugEligible.length >= 1);

  const distRes = await api('/admin/certificates-manager/distribute', {
    method: 'POST',
    body: { level: 'UG', batchSize: 2, batchDelayMs: 10, itemDelayMs: 10, dailyLimit: 450, hourlyLimit: 80 },
    token,
  });
  assert.equal(distRes.status, 202);
  assert.equal(distRes.body.queuedCount, ugEligible.length);

  // Poll until campaign completes
  let statusPayload;
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 80));
    const st = await api('/admin/certificates-manager/status', { token });
    statusPayload = st.body;
    if (statusPayload.campaign && !['Processing', 'Sending'].includes(statusPayload.campaign.status)) break;
  }
  assert.equal(statusPayload.campaign.status, 'Completed');
  assert.equal(statusPayload.campaign.counters.sentCount, ugEligible.length);
  const certEmailsAfterBulk = inbox.filter((m) => m.subject === 'Your Mind Merge 2K27 Participation Certificate');
  assert.equal(certEmailsAfterBulk.length, certEmailsBeforeBulk + ugEligible.length);

  // Verify duplicate prevention: triggering distribute again must refuse with 409 (0 unsent remain)
  const dupRes = await api('/admin/certificates-manager/distribute', {
    method: 'POST',
    body: { level: 'UG', batchSize: 2, batchDelayMs: 0, itemDelayMs: 0 },
    token,
  });
  assert.equal(dupRes.status, 409);

  // 8. Simulate a failed record on PG (or force one row to 'failed') and test Retry Failed without resending Sent rows
  const allHistoryBeforeRetry = await api('/admin/certificates-manager/history?status=sent', { token });
  assert.equal(allHistoryBeforeRetry.status, 200);
  const firstDistId = allHistoryBeforeRetry.body.items[0].id;
  await CertificateDistribution.updateOne({ _id: firstDistId }, { $set: { status: 'failed', failureReason: 'Simulated outage' } });

  const certEmailsBeforeRetry = certEmailsAfterBulk.length;
  const retryRes = await api('/admin/certificates-manager/retry-failed', { method: 'POST', body: {}, token });
  assert.equal(retryRes.status, 202);
  assert.equal(retryRes.body.retriedCount, 1);

  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 80));
    const st = await api('/admin/certificates-manager/status', { token });
    if (st.body.campaign && !['Processing', 'Sending'].includes(st.body.campaign.status)) break;
  }
  const certEmailsAfterRetry = inbox.filter((m) => m.subject === 'Your Mind Merge 2K27 Participation Certificate');
  assert.equal(certEmailsAfterRetry.length, certEmailsBeforeRetry + 1, 'Only the 1 failed row should be retried; already-sent rows skipped');

  // 9. History download PDF, CSV export, and controlled resend
  const dlRes = await api(`/admin/certificates-manager/history/${firstDistId}/download`, { token, raw: true });
  assert.equal(dlRes.status, 200);
  assert.equal(Buffer.from(await dlRes.arrayBuffer()).slice(0, 5).toString(), '%PDF-');

  const csvRes = await api('/admin/certificates-manager/history/export', { token, raw: true });
  assert.equal(csvRes.status, 200);
  const csvText = await csvRes.text();
  assert.ok(csvText.includes('Distribution ID'));
  assert.ok(csvText.includes(ugEligible[0].email));

  // Controlled resend requires explicit confirmation flag
  const unconfirmedResend = await api(`/admin/certificates-manager/history/${firstDistId}/resend`, { method: 'POST', body: {}, token });
  assert.equal(unconfirmedResend.status, 400);

  const confirmedResend = await api(`/admin/certificates-manager/history/${firstDistId}/resend`, {
    method: 'POST',
    body: { confirmResend: true },
    token,
  });
  assert.equal(confirmedResend.status, 200);
  assert.equal(confirmedResend.body.sent, true);
  assert.equal(confirmedResend.body.distribution.resendCount, 1);

  const auditRes = await AdminAuditLog.findOne({ action: 'CERTIFICATE_DISTRIBUTION_RESENT' });
  assert.ok(auditRes);
});
