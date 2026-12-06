const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const S = require('../config/symposium');

const fontFile = (pkg, file) => require.resolve(`@fontsource/${pkg}/files/${file}`);
const FONTS = {
  regular: fontFile('outfit', 'outfit-latin-400-normal.woff'),
  semibold: fontFile('outfit', 'outfit-latin-600-normal.woff'),
  bold: fontFile('outfit', 'outfit-latin-700-normal.woff'),
};

const ASSETS = path.join(__dirname, '..', '..', 'assets');
const maybe = (name) => {
  const p = path.join(ASSETS, name);
  return fs.existsSync(p) ? p : null;
};

const COLORS = {
  navy: '#080B1C',
  blue: '#1B3FA6',
  violet: '#5A2D9C',
  orange: '#FF8A00',
  emerald: '#047857',
  emeraldBg: '#ECFDF5',
  ink: '#111827',
  muted: '#4B5563',
  border: '#E5E7EB',
  soft: '#F8FAFC',
};

function fmtReceiptDate(dateVal) {
  if (!dateVal) return 'N/A';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(dateVal)) + ' IST';
  } catch {
    return new Date(dateVal).toISOString();
  }
}

/**
 * Generates an official A4 portrait Payment Receipt PDF Buffer.
 * @param {object} receipt
 * @returns {Promise<Buffer>}
 */
function renderReceiptPdf(receipt) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'portrait',
      margin: 0,
      info: {
        Title: `Mind Merge 2K27 Official Payment Receipt – ${receipt.receiptNumber}`,
        Author: `${S.department.name}, ${S.college.name}`,
        Subject: `Official Payment Receipt (${receipt.category})`,
        Keywords: `${receipt.receiptNumber}, ${(receipt.registrationIds || []).join(', ')}`,
      },
    });

    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    Object.entries(FONTS).forEach(([k, f]) => doc.registerFont(k, f));

    const W = doc.page.width; // 595.28
    const H = doc.page.height; // 841.89
    const padX = 44;
    const contentW = W - padX * 2;

    // Outer subtle background & clean border
    doc.rect(0, 0, W, H).fill('#FFFFFF');
    doc.rect(20, 20, W - 40, H - 40).lineWidth(1).stroke(COLORS.border);

    // Header banner
    const headerGrad = doc.linearGradient(0, 0, W, 148);
    headerGrad.stop(0, COLORS.navy).stop(0.6, COLORS.blue).stop(1, COLORS.violet);
    doc.rect(20, 20, W - 40, 128).fill(headerGrad);
    doc.rect(20, 145, W - 40, 3).fill(COLORS.orange);

    const mmLogo = maybe('logo-badge.png');
    const necLogo = maybe('nec-logo.png');
    if (mmLogo) doc.image(mmLogo, padX, 42, { fit: [72, 72] });
    if (necLogo) doc.image(necLogo, W - padX - 66, 44, { fit: [66, 66] });

    doc.font('bold').fontSize(22).fillColor('#FFFFFF').text('Mind Merge 2K27', 0, 40, { width: W, align: 'center' });
    doc.font('semibold').fontSize(10).fillColor('#93C5FD').text('NATIONAL LEVEL TALENT FEST', 0, 68, {
      width: W,
      align: 'center',
      characterSpacing: 1.5,
    });
    doc.font('regular').fontSize(10.5).fillColor('#E5E7EB').text('Nandha Business School', 0, 86, {
      width: W,
      align: 'center',
    });
    doc.font('bold').fontSize(12).fillColor(COLORS.orange).text('OFFICIAL PAYMENT RECEIPT', 0, 110, {
      width: W,
      align: 'center',
      characterSpacing: 1.2,
    });

    // Receipt summary strip
    let y = 172;
    doc.roundedRect(padX, y, contentW, 66, 8).fillAndStroke(COLORS.emeraldBg, '#A7F3D0');

    doc.font('semibold').fontSize(8.5).fillColor(COLORS.muted).text('RECEIPT NUMBER', padX + 16, y + 12);
    doc.font('bold').fontSize(13).fillColor(COLORS.ink).text(receipt.receiptNumber || 'N/A', padX + 16, y + 26);

    doc.font('semibold').fontSize(8.5).fillColor(COLORS.muted).text('PAYMENT STATUS', padX + 220, y + 12);
    doc.font('bold').fontSize(13).fillColor(COLORS.emerald).text(receipt.paymentStatus || 'SUCCESSFUL', padX + 220, y + 26);

    doc.font('semibold').fontSize(8.5).fillColor(COLORS.muted).text('AMOUNT PAID', W - padX - 130, y + 12, {
      width: 114,
      align: 'right',
    });
    doc.font('bold').fontSize(15).fillColor(COLORS.navy).text(`INR ${receipt.amount ?? 0}`, W - padX - 130, y + 25, {
      width: 114,
      align: 'right',
    });

    // Structured receipt rows
    y = 258;
    const regIds = (receipt.registrationIds || []).join(', ') || 'N/A';
    const eventsText = (receipt.eventNames || []).join(', ') || 'Symposium Event Registration';
    const rows = [
      ['Unique Receipt Number', receipt.receiptNumber || 'N/A'],
      ['Registration ID', regIds],
      ['Registration Date', fmtReceiptDate(receipt.registrationDate)],
      ['Payment Date', fmtReceiptDate(receipt.paymentDate)],
      ['Participant Name', receipt.studentName || 'N/A'],
      ['College Name', receipt.collegeName || 'N/A'],
      ['Email Address', receipt.email || 'N/A'],
      ['Registration Category', `${receipt.category || 'UG'} Registration`],
      ['Selected Event(s)', eventsText],
      ['Amount Paid', `INR ${receipt.amount ?? 0}`],
      ['Payment Method', receipt.paymentMethod || 'UPI'],
      ['UPI Transaction ID / UTR', receipt.transactionId || 'N/A'],
      ['Payment Status', receipt.paymentStatus || 'SUCCESSFUL'],
    ];

    doc.roundedRect(padX, y, contentW, rows.length * 34 + 14, 8).stroke(COLORS.border);
    y += 7;

    const labelW = 175;
    const valW = contentW - labelW - 32;

    rows.forEach(([label, value], index) => {
      const rowH = 34;
      if (index % 2 === 0) {
        doc.rect(padX + 1, y, contentW - 2, rowH).fill(COLORS.soft);
      }
      doc.font('semibold').fontSize(9.5).fillColor(COLORS.muted).text(label, padX + 16, y + 10, {
        width: labelW,
      });
      doc
        .font(index === rows.length - 1 ? 'bold' : 'regular')
        .fontSize(9.5)
        .fillColor(index === rows.length - 1 ? COLORS.emerald : COLORS.ink)
        .text(String(value), padX + 16 + labelW, y + 10, {
          width: valW,
          ellipsis: true,
        });

      if (index < rows.length - 1) {
        doc.moveTo(padX + 10, y + rowH).lineTo(W - padX - 10, y + rowH).lineWidth(0.5).stroke(COLORS.border);
      }
      y += rowH;
    });

    // Verification & institution footer
    const footerY = H - 118;
    doc.moveTo(padX, footerY).lineTo(W - padX, footerY).lineWidth(1).stroke(COLORS.orange);

    doc.font('bold').fontSize(11).fillColor(COLORS.blue).text('Thank you for registering for Mind Merge 2K27!', 0, footerY + 14, {
      width: W,
      align: 'center',
    });
    doc.font('semibold').fontSize(9.5).fillColor(COLORS.ink).text('Organized by Nandha Business School.', 0, footerY + 32, {
      width: W,
      align: 'center',
    });
    doc.font('regular').fontSize(8.5).fillColor(COLORS.muted).text('This is a computer-generated payment receipt.', 0, footerY + 48, {
      width: W,
      align: 'center',
    });
    doc
      .font('regular')
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text(`${S.college.name}, ${S.college.place} · ${S.college.websiteLabel}`, 0, footerY + 64, {
        width: W,
        align: 'center',
      });

    doc.end();
  });
}

module.exports = { renderReceiptPdf };
