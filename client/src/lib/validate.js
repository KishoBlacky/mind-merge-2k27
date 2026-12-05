const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_EXT_RE = /\.(jpe?g|png)$/i;

export function validateScreenshotFile(file, maxUploadMb = 5) {
  if (!file) return 'Upload your payment screenshot (JPG, JPEG, or PNG).';
  const mime = String(file.type || '').toLowerCase();
  if ((mime && !ALLOWED_MIME.has(mime)) || !ALLOWED_EXT_RE.test(file.name || '')) {
    return 'Only JPG, JPEG, and PNG images are allowed.';
  }
  if (file.size > maxUploadMb * 1024 * 1024) {
    return `Screenshot must be ${maxUploadMb} MB or smaller.`;
  }
  return undefined;
}

// Mirrors the server-side rules so students get instant feedback. The server re-checks everything.
export function validateRegistration(v, { paymentEnabled, maxUploadMb = 5, screenshotFile = null }) {
  const e = {};
  const name = v.name.trim();
  if (name.length < 2) e.name = 'Enter your full name.';
  else if (!/^[\p{L}][\p{L}\p{M}\s.'-]*$/u.test(name)) e.name = 'Use letters, spaces, dots and hyphens only.';

  const roll = v.rollNumber.trim();
  if (!roll) e.rollNumber = 'Enter your roll number.';
  else if (roll.length < 3) e.rollNumber = 'Roll number looks too short.';
  else if (!/^[A-Za-z0-9][A-Za-z0-9\-/_.]*$/.test(roll)) e.rollNumber = 'Use letters, numbers and - / _ . only.';

  const mobile = v.mobileNumber.trim().replace(/[\s()-]/g, '');
  if (!mobile) e.mobileNumber = 'Enter your mobile number.';
  else if (!/^(?:\+91)?[6-9]\d{9}$|^\+?\d{10,15}$/.test(mobile)) e.mobileNumber = 'Enter a valid 10-digit mobile number.';

  if (v.college.trim().length < 3) e.college = 'Enter your college name.';
  if (v.department.trim().length < 2) e.department = 'Enter your department.';
  if (!v.yearOfStudy.trim()) e.yearOfStudy = 'Select your year of study.';

  const email = v.email.trim();
  if (!email) e.email = 'Enter your email address.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) e.email = 'Enter a valid email address, like name@college.edu.';

  if (!v.level) e.level = 'Choose UG or PG.';
  if (!v.events.length) e.events = 'Select at least one event.';

  if (paymentEnabled) {
    if (!v.transactionRef.trim()) e.transactionRef = 'Enter the transaction ID / UTR number from your payment.';
    else if (!/^[A-Za-z0-9]{6,30}$/.test(v.transactionRef.trim())) {
      e.transactionRef = 'Enter the 6–30 character transaction or UTR number from your payment app.';
    }
    const fileErr = validateScreenshotFile(screenshotFile, maxUploadMb);
    if (fileErr) e.screenshot = fileErr;
  }
  return e;
}
