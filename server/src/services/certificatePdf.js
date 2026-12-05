const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const S = require('../config/symposium');

const fontFile = (pkg, file) => require.resolve(`@fontsource/${pkg}/files/${file}`);
const FONTS = {
  regular: fontFile('outfit', 'outfit-latin-400-normal.woff'),
  semibold: fontFile('outfit', 'outfit-latin-600-normal.woff'),
  bold: fontFile('outfit', 'outfit-latin-700-normal.woff'),
  script: fontFile('great-vibes', 'great-vibes-latin-400-normal.woff'),
};

const ASSETS = path.join(__dirname, '..', '..', 'assets');
// Optional images. Drop files with these names in server/assets and they are used automatically.
const maybe = (name) => {
  const p = path.join(ASSETS, name);
  return fs.existsSync(p) ? p : null;
};

const COLORS = { blue: '#1b3fa6', violet: '#5a2d9c', orange: '#f7931e', ink: '#171a3d', muted: '#5b6088', paper: '#fbfbff' };

/**
 * Renders the participation certificate to a PDF Buffer (A4 landscape).
 * @param {{certificateId:string, studentName:string, college:string, eventName:string, symposiumDate:string}} data
 */
function renderCertificate(data) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 0,
      info: {
        Title: `Mind Merge 2K27 Certificate – ${data.studentName}`,
        Author: `${S.department.name}, ${S.college.name}`,
        Subject: `Participation certificate: ${data.eventName}`,
        Keywords: data.certificateId,
      },
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    Object.entries(FONTS).forEach(([k, f]) => doc.registerFont(k, f));

    const W = doc.page.width; // 841.89
    const H = doc.page.height; // 595.28
    const cx = W / 2;

    // Background and gradient frame
    doc.rect(0, 0, W, H).fill(COLORS.paper);
    const frame = doc.linearGradient(0, 0, W, H);
    frame.stop(0, COLORS.blue).stop(1, COLORS.violet);
    doc.rect(18, 18, W - 36, H - 36).lineWidth(7).stroke(frame);
    doc.rect(32, 32, W - 64, H - 64).lineWidth(1).stroke(COLORS.orange);

    // Corner accents
    doc.save().fillColor(COLORS.orange);
    [[32, 32, 1, 1], [W - 32, 32, -1, 1], [32, H - 32, 1, -1], [W - 32, H - 32, -1, -1]].forEach(([x, y, dx, dy]) => {
      doc.moveTo(x, y).lineTo(x + 34 * dx, y).lineTo(x, y + 34 * dy).closePath().fill();
    });
    doc.restore();

    // Logos: Mind Merge badge (top left); optional college logos (top right)
    const mmLogo = maybe('logo-badge.png');
    const necLogo = maybe('nec-logo.png');
    const nbsLogo = maybe('nbs-logo.png');
    if (mmLogo) doc.image(mmLogo, 60, 46, { fit: [92, 92] });
    if (necLogo) doc.image(necLogo, W - 168, 54, { fit: [108, 76], align: 'center', valign: 'center' });
    if (nbsLogo) doc.image(nbsLogo, W - 248, 54, { fit: [70, 56] });

    // Institution
    doc.font('semibold').fontSize(15).fillColor(COLORS.blue).text(S.college.name.toUpperCase(), 0, 54, { width: W, align: 'center', characterSpacing: 1.2 });
    doc.font('regular').fontSize(10).fillColor(COLORS.muted).text(`${S.department.name}  |  ${S.college.place}`, 0, 74, { width: W, align: 'center' });

    // Brand
    doc.font('bold').fontSize(40).fillColor(COLORS.ink);
    const mind = 'Mind ';
    const merge = 'Merge';
    const tail = ' 2K27';
    const wMind = doc.widthOfString(mind);
    const wMerge = doc.widthOfString(merge);
    const wTail = doc.widthOfString(tail);
    const startX = cx - (wMind + wMerge + wTail) / 2;
    doc.fillColor(COLORS.ink).text(mind, startX, 98, { lineBreak: false });
    doc.fillColor(COLORS.orange).text(merge, startX + wMind, 98, { lineBreak: false });
    doc.fillColor(COLORS.ink).text(tail, startX + wMind + wMerge, 98, { lineBreak: false });
    doc.font('regular').fontSize(11).fillColor(COLORS.violet).text(`${S.subtitle}  ·  ${S.tagline}`, 0, 146, { width: W, align: 'center' });

    // Title
    doc.font('semibold').fontSize(22).fillColor(COLORS.blue).text('Certificate of Participation', 0, 178, { width: W, align: 'center', characterSpacing: 2 });
    doc.moveTo(cx - 70, 208).lineTo(cx + 70, 208).lineWidth(2).stroke(COLORS.orange);

    doc.font('regular').fontSize(13).fillColor(COLORS.muted).text('This is to certify that', 0, 222, { width: W, align: 'center' });

    // Student name: shrink to fit long names
    let size = 46;
    doc.font('script');
    while (size > 22 && doc.fontSize(size).widthOfString(data.studentName) > W - 200) size -= 2;
    doc.font('script').fontSize(size).fillColor(COLORS.ink).text(data.studentName, 0, 244, { width: W, align: 'center', lineBreak: false });
    doc.moveTo(cx - 230, 306).lineTo(cx + 230, 306).lineWidth(0.8).stroke('#c9cce6');

    doc.font('regular').fontSize(13).fillColor(COLORS.muted).text('from', 0, 314, { width: W, align: 'center' });
    doc.font('semibold').fontSize(16).fillColor(COLORS.ink).text(data.college, 100, 332, { width: W - 200, align: 'center', height: 24, ellipsis: true });

    doc.font('regular').fontSize(13).fillColor(COLORS.muted).text('has participated in the event', 0, 362, { width: W, align: 'center' });
    doc.font('bold').fontSize(22).fillColor(COLORS.violet).text(data.eventName, 100, 382, { width: W - 200, align: 'center', height: 30, ellipsis: true });
    doc.font('regular').fontSize(12.5).fillColor(COLORS.muted).text(
      `conducted as part of ${S.name}, ${S.subtitle}, held on ${data.symposiumDate} at ${S.venue}, ${S.college.name}, ${S.college.place}.`,
      120, 418, { width: W - 240, align: 'center', lineGap: 2 }
    );

    // Signatures (three columns). Optional PNGs: signature-convenor.png, signature-head.png, signature-principal.png
    const sigY = 490;
    const cols = [
      { x: 150, img: maybe('signature-convenor.png'), lines: [S.contacts.convenors.map((c) => c.name).join(' & '), 'Convenors, Nandha Business School'] },
      { x: cx, img: maybe('signature-head.png'), lines: [S.contacts.head.name, 'Head, Nandha Business School'] },
      { x: W - 150, img: maybe('signature-principal.png'), lines: [S.contacts.principal.name, 'Principal'] },
    ];
    cols.forEach((c) => {
      if (c.img) doc.image(c.img, c.x - 50, sigY - 38, { fit: [100, 36] });
      doc.moveTo(c.x - 100, sigY).lineTo(c.x + 100, sigY).lineWidth(0.8).stroke(COLORS.muted);
      doc.font('semibold').fontSize(9.5).fillColor(COLORS.ink).text(c.lines[0], c.x - 110, sigY + 5, { width: 220, align: 'center' });
      doc.font('regular').fontSize(8.5).fillColor(COLORS.muted).text(c.lines[1], c.x - 110, sigY + 18, { width: 220, align: 'center' });
    });

    // Footer: certificate ID
    doc.font('regular').fontSize(8.5).fillColor(COLORS.muted).text(`Certificate ID: ${data.certificateId}`, 50, H - 50, { width: W - 100, align: 'center' });

    doc.end();
  });
}

module.exports = { renderCertificate };
