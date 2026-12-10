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

const formatRegIds = (registrations = [], fallbackId = '') => {
  const ids = registrations.map((r) => r.registrationId).filter(Boolean);
  return ids.length ? ids.join(', ') : fallbackId || 'N/A';
};

/** EMAIL TEMPLATE 1 – APPROVED + RECEIPT ATTACHMENT */
function paymentApprovedEmail({ student, payment, registrations = [], receipt = null }) {
  const regIds = formatRegIds(registrations, receipt?.registrationIds?.[0] || payment?.registrationIds?.[0]);
  const receiptNumber = receipt?.receiptNumber || payment?.receipt?.receiptNumber || '';
  const amount = receipt?.amount ?? payment?.verifiedTransactionAmount ?? payment?.expectedAmount ?? payment?.amount ?? student?.payment?.amount ?? 0;
  const utr = receipt?.transactionId || payment?.verifiedTransactionId || payment?.transactionId || payment?.submittedUtr || student?.payment?.transactionRef || 'N/A';
  const category = receipt?.category || payment?.category || student?.level || 'UG';
  const eventList = receipt?.eventNames?.length ? receipt.eventNames : registrations.map((r) => r.eventName).filter(Boolean);
  const eventNames = eventList.join(', ') || 'Registered Event';

  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Dear ${h(student.name)},</p>
    <p style="margin:0 0 12px 0;font-size:18px;color:#047857;"><strong>Congratulations!</strong></p>
    <p style="margin:0 0 12px 0;">Your registration for Mind Merge 2K27 – National Level Talent Fest has been successfully confirmed.</p>
    <p style="margin:0 0 16px 0;">We have successfully verified your payment.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.soft};border-radius:10px;margin:16px 0;border:1px solid ${C.line};">
      <tr><td style="padding:16px 18px;font-size:14px;line-height:1.8;">
        <div style="font-size:12px;font-weight:700;letter-spacing:.08em;color:${C.blue};margin-bottom:6px;">REGISTRATION DETAILS</div>
        ${receiptNumber ? `<strong>Receipt Number:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(receiptNumber)}</span><br>` : ''}
        <strong>Registration ID:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(regIds)}</span><br>
        <strong>Participant Name:</strong> ${h(student.name)}<br>
        <strong>Category:</strong> ${h(category)}<br>
        <strong>Selected Events:</strong> ${h(eventNames)}<br>
        <strong>Amount Paid:</strong> ₹${h(String(amount))}<br>
        <strong>Transaction ID / UTR:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(utr)}</span><br>
        <strong>Payment Status:</strong> <strong style="color:#047857;">SUCCESSFUL (APPROVED)</strong>
      </td></tr>
    </table>
    <p style="margin:0 0 12px 0;">Your official payment receipt is attached to this email as a PDF document.</p>
    <p style="margin:0 0 12px 0;">Please keep this receipt for future reference.</p>
    <p style="margin:0 0 12px 0;">We look forward to welcoming you to Mind Merge 2K27!</p>
    <p style="margin:0 0 12px 0;">Regards,<br><strong>Mind Merge 2K27 Organizing Team</strong><br>Nandha Business School</p>`;

  const text = [
    `Dear ${student.name},`,
    '',
    'Congratulations!',
    '',
    'Your registration for Mind Merge 2K27 – National Level Talent Fest has been successfully confirmed.',
    '',
    'We have successfully verified your payment.',
    '',
    'Registration Details:',
    ...(receiptNumber ? [`- Receipt Number: ${receiptNumber}`] : []),
    `- Registration ID: ${regIds}`,
    `- Participant Name: ${student.name}`,
    `- Category: ${category}`,
    `- Selected Events: ${eventNames}`,
    `- Amount Paid: ₹${amount}`,
    `- Transaction ID / UTR: ${utr}`,
    '- Payment Status: SUCCESSFUL (APPROVED)',
    '',
    'Your official payment receipt is attached to this email as a PDF document.',
    '',
    'Please keep this receipt for future reference.',
    '',
    'We look forward to welcoming you to Mind Merge 2K27!',
    '',
    'Regards,',
    'Mind Merge 2K27 Organizing Team',
    'Nandha Business School',
  ].join('\n');

  return {
    subject: 'Mind Merge 2K27 | Registration Confirmed – Payment Receipt',
    html: layout({ preheader: 'Your Mind Merge 2K27 registration is confirmed. Official PDF payment receipt attached.', title: 'Registration Confirmed – Payment Receipt', bodyHtml }),
    text,
  };
}

/** EMAIL TEMPLATE 2 – REJECTED */
function paymentRejectedEmail({ student, payment, registrations = [], reason }) {
  const amount = payment?.expectedAmount ?? payment?.amount ?? student?.payment?.amount ?? 0;
  const utr = payment?.submittedUtr || payment?.transactionId || student?.payment?.transactionRef || 'N/A';
  const category = payment?.category || student?.level || 'UG';
  const exactReason = reason || payment?.rejectionReason || 'Payment verification failed.';

  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Dear Participant,</p>
    <p style="margin:0 0 16px 0;">We regret to inform you that your payment verification was unsuccessful.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.soft};border-radius:10px;margin:16px 0;border:1px solid ${C.line};">
      <tr><td style="padding:16px 18px;font-size:14px;line-height:1.8;">
        <div style="font-size:12px;font-weight:700;letter-spacing:.08em;color:#b91c1c;margin-bottom:6px;">PAYMENT DETAILS</div>
        <strong>Participant Name:</strong> ${h(student.name)}<br>
        <strong>Category:</strong> ${h(category)}<br>
        <strong>Expected Amount:</strong> ₹${h(String(amount))}<br>
        <strong>Submitted UTR:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(utr)}</span><br>
        <strong>Registration Status:</strong> <strong style="color:#b91c1c;">REJECTED</strong>
      </td></tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;margin:16px 0;">
      <tr><td style="padding:14px 18px;font-size:14px;line-height:1.7;color:#7f1d1d;">
        <div style="font-size:12px;font-weight:700;letter-spacing:.06em;margin-bottom:4px;">REASON FOR REJECTION:</div>
        ${h(exactReason)}
      </td></tr>
    </table>
    <p style="margin:0 0 12px 0;">Please review the details and contact the Mind Merge 2K27 organizing team for further assistance.</p>
    <p style="margin:0 0 12px 0;">Regards,<br><strong>Mind Merge 2K27 Organizing Team.</strong></p>`;

  const text = [
    'Dear Participant,',
    '',
    'We regret to inform you that your payment verification was unsuccessful.',
    '',
    'PAYMENT DETAILS',
    '',
    `Participant Name: ${student.name}`,
    `Category: ${category}`,
    `Expected Amount: ₹${amount}`,
    `Submitted UTR: ${utr}`,
    'Registration Status: REJECTED',
    '',
    'REASON FOR REJECTION:',
    '',
    exactReason,
    '',
    'Please review the details and contact the Mind Merge 2K27 organizing team for further assistance.',
    '',
    'Regards,',
    'Mind Merge 2K27 Organizing Team.',
  ].join('\n');

  return {
    subject: 'Mind Merge 2K27 – Payment Verification Unsuccessful',
    html: layout({ preheader: 'Payment verification unsuccessful for Mind Merge 2K27.', title: 'Payment Verification Unsuccessful', bodyHtml }),
    text,
  };
}

/** EMAIL TEMPLATE 3 – MANUAL REVIEW (never describes manual review as approval) */
function manualReviewEmail({ student, payment, registrations = [] }) {
  const regIds = formatRegIds(registrations, payment?.registrationIds?.[0]);
  const utr = payment?.submittedUtr || payment?.transactionId || student?.payment?.transactionRef || 'N/A';
  const category = payment?.category || student?.level || 'UG';

  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Dear Participant,</p>
    <p style="margin:0 0 12px 0;">We have received your registration and payment information.</p>
    <p style="margin:0 0 16px 0;">Our organizing team needs to review the submitted transaction details before confirming your registration.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.soft};border-radius:10px;margin:16px 0;border:1px solid ${C.line};">
      <tr><td style="padding:16px 18px;font-size:14px;line-height:1.8;">
        <strong>Registration ID:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(regIds)}</span><br>
        <strong>Participant Name:</strong> ${h(student.name)}<br>
        <strong>Category:</strong> ${h(category)}<br>
        <strong>Submitted UTR:</strong> <span style="font-family:Consolas,Menlo,monospace;">${h(utr)}</span>
      </td></tr>
    </table>
    <p style="margin:0 0 12px 0;">Our team will contact you after reviewing your payment details.</p>
    <p style="margin:0 0 12px 0;">Regards,<br><strong>Mind Merge 2K27 Organizing Team.</strong></p>`;

  const text = [
    'Dear Participant,',
    '',
    'We have received your registration and payment information.',
    '',
    'Our organizing team needs to review the submitted transaction details before confirming your registration.',
    '',
    `Registration ID: ${regIds}`,
    `Participant Name: ${student.name}`,
    `Category: ${category}`,
    `Submitted UTR: ${utr}`,
    '',
    'Our team will contact you after reviewing your payment details.',
    '',
    'Regards,',
    'Mind Merge 2K27 Organizing Team.',
  ].join('\n');

  return {
    subject: 'Mind Merge 2K27 – Payment Details Received',
    html: layout({ preheader: 'Payment details received for Mind Merge 2K27.', title: 'Payment Details Received', bodyHtml }),
    text,
  };
}

function adminManualReviewAlert({ student, payment, registrations = [], verificationResult }) {
  const regIds = formatRegIds(registrations, payment?.registrationIds?.[0]);
  const bodyHtml = `
    <p style="margin:0 0 12px 0;"><strong>Admin Action Required: Manual Payment Review</strong></p>
    <p style="margin:0 0 12px 0;">A registration payment submission was routed to <strong>MANUAL REVIEW</strong> and requires inspection in the Admin Dashboard.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.soft};border-radius:10px;margin:16px 0;border:1px solid ${C.line};">
      <tr><td style="padding:14px 18px;font-size:14px;line-height:1.7;">
        <strong>Registration ID:</strong> ${h(regIds)}<br>
        <strong>Participant:</strong> ${h(student.name)} (${h(student.email)})<br>
        <strong>Category &amp; Expected Fee:</strong> ${h(payment.category)} · ₹${h(String(payment.expectedAmount))}<br>
        <strong>Submitted UTR:</strong> ${h(payment.submittedUtr || payment.transactionId || 'N/A')}<br>
        <strong>Verification Note:</strong> ${h(verificationResult?.reason || 'Automated verification unavailable or inconclusive.')}
      </td></tr>
    </table>`;
  return {
    subject: `[Manual Review] Mind Merge 2K27 Payment – ${regIds}`,
    html: layout({ preheader: 'A payment submission requires manual review.', title: 'Admin Manual Review Alert', bodyHtml }),
    text: `Admin Action Required: Manual Payment Review\nRegistration ID: ${regIds}\nParticipant: ${student.name} (${student.email})\nCategory: ${payment.category} (Expected ₹${payment.expectedAmount})\nSubmitted UTR: ${payment.submittedUtr || payment.transactionId}\nReason: ${verificationResult?.reason || 'Automated verification unavailable or inconclusive.'}`,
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

function adminPasswordResetEmail({ admin, resetUrl, expiresMinutes = 15 }) {
  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Hello ${h(admin.name)},</p>
    <p style="margin:0 0 12px 0;">We received a request to reset the password for your Mind Merge 2K27 Admin Dashboard account (<strong>${h(admin.email)}</strong>).</p>
    <p style="margin:0 0 16px 0;">Click the button below within <strong>${expiresMinutes} minutes</strong> to choose a new password:</p>
    <p style="margin:0 0 20px 0;">
      <a href="${h(resetUrl)}" style="display:inline-block;background:${C.blue};color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px;">Reset Admin Password</a>
    </p>
    <p style="margin:0 0 12px 0;font-size:13px;color:#5b6088;">If the button does not work, paste this link into your browser:<br><span style="word-break:break-all;font-family:Consolas,Menlo,monospace;">${h(resetUrl)}</span></p>
    <p style="margin:0 0 12px 0;font-size:13px;color:#5b6088;">If you did not request this password reset, you can safely ignore this email. Your current password will remain unchanged.</p>
    <p style="margin:0 0 12px 0;">Regards,<br><strong>Mind Merge 2K27 Security</strong></p>`;

  return {
    subject: 'Mind Merge 2K27 – Admin Password Reset Request',
    html: layout({ preheader: 'Reset your Mind Merge 2K27 admin password.', title: 'Admin Password Reset', bodyHtml }),
    text: [
      `Hello ${admin.name},`,
      '',
      `We received a request to reset the password for your Mind Merge 2K27 Admin account (${admin.email}).`,
      `Reset link (expires in ${expiresMinutes} minutes): ${resetUrl}`,
      '',
      'If you did not request this, ignore this email.',
    ].join('\n'),
  };
}

function personalizedCertificateEmail({ studentName, college, eventName }) {
  const safeName = studentName || 'Participant';
  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Dear ${h(safeName)},</p>
    <p style="margin:0 0 12px 0;font-size:18px;color:#047857;"><strong>Congratulations!</strong></p>
    <p style="margin:0 0 12px 0;">Thank you for being part of Mind Merge 2K27 – National Level Talent Fest.</p>
    <p style="margin:0 0 12px 0;">We are delighted to share your personalized participation certificate.</p>
    <p style="margin:0 0 14px 0;">Your certificate includes your name, college name and event name.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.soft};border-radius:10px;margin:16px 0;border:1px solid ${C.line};">
      <tr><td style="padding:14px 18px;font-size:14px;line-height:1.8;">
        <div style="font-size:12px;font-weight:700;letter-spacing:.08em;color:${C.blue};margin-bottom:4px;">CERTIFICATE DETAILS</div>
        <strong>Participant Name:</strong> ${h(safeName)}<br>
        ${college ? `<strong>College Name:</strong> ${h(college)}<br>` : ''}
        ${eventName ? `<strong>Event Name:</strong> ${h(eventName)}` : ''}
      </td></tr>
    </table>
    <p style="margin:0 0 12px 0;">Please find your certificate attached to this email.</p>
    <p style="margin:0 0 12px 0;">Thank you for your participation and contribution towards making this event successful.</p>
    <p style="margin:0 0 12px 0;">Best Regards,<br><strong>Mind Merge 2K27 Organizing Team</strong><br>Nandha Business School</p>`;

  const text = [
    `Dear ${safeName},`,
    '',
    'Congratulations!',
    '',
    'Thank you for being part of Mind Merge 2K27 – National Level Talent Fest.',
    '',
    'We are delighted to share your personalized participation certificate.',
    '',
    'Your certificate includes your name, college name and event name.',
    '',
    'Please find your certificate attached to this email.',
    '',
    'Thank you for your participation and contribution towards making this event successful.',
    '',
    'Best Regards,',
    'Mind Merge 2K27 Organizing Team',
    'Nandha Business School',
  ].join('\n');

  return {
    subject: 'Your Mind Merge 2K27 Participation Certificate',
    html: layout({
      preheader: 'Your personalized Mind Merge 2K27 Participation Certificate is attached.',
      title: 'Your Mind Merge 2K27 Participation Certificate',
      bodyHtml,
    }),
    text,
  };
}

module.exports = {
  paymentApprovedEmail,
  paymentRejectedEmail,
  manualReviewEmail,
  adminManualReviewAlert,
  adminPasswordResetEmail,
  certificateEmail,
  personalizedCertificateEmail,
};
