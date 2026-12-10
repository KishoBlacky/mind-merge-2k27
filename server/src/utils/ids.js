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
const newReceiptNumber = () => `MM27-RCP-${randomCode(8)}`;
const newAdminId = () => `ADM-${randomCode(6)}`;
const newCampaignId = () => `CAMP-${randomCode(6)}`;
const newDistributionId = () => `DIST-${randomCode(8)}`;

module.exports = {
  randomCode,
  newRegistrationId,
  newCertificateId,
  newPaymentId,
  newReceiptNumber,
  newAdminId,
  newCampaignId,
  newDistributionId,
};
