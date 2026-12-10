const crypto = require('crypto');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const S = require('../config/symposium');
const { AppError } = require('../utils/helpers');

const FONT_MAP = {
  timesBold: StandardFonts.TimesRomanBold,
  times: StandardFonts.TimesRoman,
  helveticaBold: StandardFonts.HelveticaBold,
  helvetica: StandardFonts.Helvetica,
  courierBold: StandardFonts.CourierBold,
};

function toPdfBuffer(input) {
  if (!input) return null;
  if (Buffer.isBuffer(input)) return input;
  if (input instanceof Uint8Array) return Buffer.from(input);
  if (Buffer.isBuffer(input.buffer)) return input.buffer;
  if (input.buffer instanceof Uint8Array || input.buffer instanceof ArrayBuffer) {
    return Buffer.from(input.buffer);
  }
  return null;
}

function isPdfBuffer(input) {
  const buffer = toPdfBuffer(input);
  if (!buffer || buffer.length < 16) return false;
  // Allow optional whitespace / BOM before %PDF-
  const head = buffer.slice(0, 64).toString('latin1');
  return head.includes('%PDF-');
}

function parseHexColor(hex) {
  const clean = String(hex || '#111827').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return rgb(0.067, 0.094, 0.153);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function sanitizePdfText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    // Replace common punctuation outside WinAnsi cleanly
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    // Keep standard printable WinAnsi characters only
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fitTextToWidth(font, rawText, requestedSize, minSize, maxWidthPt) {
  let text = sanitizePdfText(rawText);
  if (!text) return { text: '', size: requestedSize, width: 0 };

  let size = Math.max(8, Number(requestedSize) || 16);
  const floor = Math.max(6, Math.min(size, Number(minSize) || 9));

  while (size > floor && font.widthOfTextAtSize(text, size) > maxWidthPt) {
    size -= 0.5;
  }

  if (font.widthOfTextAtSize(text, size) > maxWidthPt) {
    while (text.length > 3 && font.widthOfTextAtSize(`${text}...`, size) > maxWidthPt) {
      text = text.slice(0, -1).trimEnd();
    }
    text = `${text}...`;
  }

  return {
    text,
    size,
    width: font.widthOfTextAtSize(text, size),
  };
}

/**
 * Validates an uploaded PDF template buffer, inspects page 1 dimensions, and returns metadata.
 */
async function inspectPdfTemplate(buffer) {
  if (!isPdfBuffer(buffer)) {
    throw new AppError(400, 'Uploaded file is not a valid PDF document.');
  }

  let pdfDoc;
  try {
    pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  } catch (err) {
    if (/encrypted/i.test(err.message || '')) {
      throw new AppError(400, 'Password-protected or encrypted PDFs are not supported. Upload an unencrypted PDF.');
    }
    throw new AppError(400, 'Could not read the uploaded PDF. Ensure it is a valid, uncorrupted PDF file.');
  }

  const pageCount = pdfDoc.getPageCount();
  if (pageCount < 1) {
    throw new AppError(400, 'The uploaded PDF contains no pages.');
  }

  const page = pdfDoc.getPage(0);
  const { width, height } = page.getSize();
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  return {
    pageCount,
    pageWidth: Number(width.toFixed(2)),
    pageHeight: Number(height.toFixed(2)),
    sha256,
  };
}

/**
 * Generates an individually personalized PDF from an existing template PDF buffer without mutating the source.
 */
async function personalizeCertificatePdf({ templateBuffer, fields, participant }) {
  const buf = toPdfBuffer(templateBuffer);
  if (!isPdfBuffer(buf)) {
    throw new AppError(500, 'Certificate template PDF buffer is invalid or missing.');
  }

  const pdfDoc = await PDFDocument.load(buf);
  const page = pdfDoc.getPage(0);
  const { width, height } = page.getSize();

  const fontCache = new Map();
  const loadFont = async (family) => {
    const key = FONT_MAP[family] ? family : 'timesBold';
    if (!fontCache.has(key)) {
      fontCache.set(key, await pdfDoc.embedFont(FONT_MAP[key]));
    }
    return fontCache.get(key);
  };

  const entries = [
    { key: 'studentName', value: participant.studentName },
    { key: 'college', value: participant.college },
    { key: 'eventName', value: participant.eventName },
  ];

  for (const entry of entries) {
    const cfg = fields?.[entry.key];
    if (!cfg) continue;

    const rawValue = cfg.uppercase ? String(entry.value || '').toUpperCase() : String(entry.value || '');
    if (!rawValue.trim()) continue;

    const font = await loadFont(cfg.fontFamily);
    const boxLeftPt = (Math.max(0, Math.min(98, Number(cfg.xPct) || 0)) / 100) * width;
    const maxBoxWidthPt = Math.max(40, (Math.max(5, Math.min(98, Number(cfg.maxWidthPct) || 50)) / 100) * width);
    const clampedBoxWidthPt = Math.min(maxBoxWidthPt, width - boxLeftPt - 8);

    const fitted = fitTextToWidth(font, rawValue, cfg.fontSize, cfg.minFontSize, Math.max(40, clampedBoxWidthPt));
    if (!fitted.text) continue;

    let drawX = boxLeftPt;
    if (cfg.align === 'center') {
      drawX = boxLeftPt + Math.max(0, (clampedBoxWidthPt - fitted.width) / 2);
    } else if (cfg.align === 'right') {
      drawX = boxLeftPt + Math.max(0, clampedBoxWidthPt - fitted.width);
    }

    const baselineY = height - (Math.max(2, Math.min(98, Number(cfg.yPct) || 50)) / 100) * height;
    const safeY = Math.max(8, Math.min(height - fitted.size, baselineY));

    page.drawText(fitted.text, {
      x: Math.max(8, Math.min(width - fitted.width - 8, drawX)),
      y: safeY,
      size: fitted.size,
      font,
      color: parseHexColor(cfg.color),
    });
  }

  pdfDoc.setTitle(`Mind Merge 2K27 Certificate - ${sanitizePdfText(participant.studentName)}`);
  pdfDoc.setAuthor(`${S.department.name}, ${S.college.name}`);
  pdfDoc.setSubject(`Participation Certificate - ${sanitizePdfText(participant.eventName)}`);
  pdfDoc.setCreator('Mind Merge 2K27 Certificate Automation Engine');

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

function buildCertificateFilename(participant) {
  const safeName = sanitizePdfText(participant.studentName || 'Participant')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'Participant';
  const regId = sanitizePdfText(participant.registrationId || 'MM27').replace(/[^A-Za-z0-9-]+/g, '') || 'MM27';
  return `MindMerge2K27-Certificate-${regId}-${safeName}.pdf`;
}

module.exports = {
  toPdfBuffer,
  isPdfBuffer,
  inspectPdfTemplate,
  personalizeCertificatePdf,
  buildCertificateFilename,
  sanitizePdfText,
};
