const ExcelJS = require('exceljs');
const { listRegistrations } = require('./adminQueries');
const { Event } = require('../models');

const COLUMNS = [
  { header: 'Registration ID', key: 'registrationId', width: 18 },
  { header: 'Student name', key: 'name', width: 26 },
  { header: 'Roll number', key: 'rollNumber', width: 16 },
  { header: 'Mobile number', key: 'mobileNumber', width: 16 },
  { header: 'College', key: 'college', width: 34 },
  { header: 'Department', key: 'department', width: 22 },
  { header: 'Year of study', key: 'yearOfStudy', width: 14 },
  { header: 'Level', key: 'level', width: 8 },
  { header: 'Email', key: 'email', width: 30 },
  { header: 'Event', key: 'event', width: 30 },
  { header: 'Participation', key: 'participation', width: 16 },
  { header: 'Payment ID', key: 'paymentId', width: 16 },
  { header: 'Fee (INR)', key: 'amount', width: 10 },
  { header: 'Payment status', key: 'paymentStatus', width: 15 },
  { header: 'Transaction ref', key: 'transactionRef', width: 18 },
  { header: 'Rejection reason', key: 'rejectionReason', width: 26 },
  { header: 'Registered on', key: 'registeredAt', width: 20 },
  { header: 'Certificate ID', key: 'certificateId', width: 22 },
  { header: 'Certificate email', key: 'certificateEmail', width: 16 },
];

const label = (s) => (s || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '');

function toRow(r) {
  return {
    registrationId: r.registrationId,
    name: r.student?.name,
    rollNumber: r.student?.rollNumber,
    mobileNumber: r.student?.mobileNumber || '',
    college: r.student?.college,
    department: r.student?.department || '',
    yearOfStudy: r.student?.yearOfStudy || '',
    level: r.student?.level,
    email: r.student?.email,
    event: r.event?.name,
    participation: label(r.participation),
    paymentId: r.paymentRecord?.paymentId || r.student?.payment?.paymentId || '',
    amount: r.paymentRecord?.expectedAmount ?? r.student?.payment?.amount,
    paymentStatus: r.paymentRecord?.status || (r.student?.payment?.status === 'verified' ? 'APPROVED' : r.student?.payment?.status === 'rejected' ? 'REJECTED' : r.student?.payment?.status === 'pending' ? 'MANUAL REVIEW' : r.student?.payment?.status || 'MANUAL REVIEW'),
    transactionRef: r.paymentRecord?.submittedUtr || r.paymentRecord?.transactionId || r.student?.payment?.transactionRef || '',
    rejectionReason: r.paymentRecord?.rejectionReason || r.student?.payment?.rejectionReason || '',
    registeredAt: fmt(r.registeredAt),
    certificateId: r.certificate?.certificateId || '',
    certificateEmail: r.certificate ? label(r.certificate.emailStatus) : 'Not generated',
  };
}

// Stops spreadsheet apps from running a cell that starts with = + - @ as a formula.
const safe = (v) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

function addSheet(wb, name, rows) {
  const ws = wb.addWorksheet(name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet');
  ws.columns = COLUMNS;
  rows.forEach((r) => {
    const row = toRow(r);
    Object.keys(row).forEach((k) => (row[k] = safe(row[k])));
    ws.addRow(row);
  });
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B3FA6' } };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = { from: 'A1', to: { row: 1, column: COLUMNS.length } };
  return ws;
}

const all = (q) => listRegistrations({ ...q, page: 1, limit: 100000 }, { paginate: false });

/** Returns { filename, contentType, buffer } for the requested export. */
async function buildExport({ format, query, layout }) {
  const stamp = new Date().toISOString().slice(0, 10);
  const { items } = await all(query);

  if (format === 'csv') {
    const esc = (v) => {
      const s = String(safe(v ?? ''));
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [COLUMNS.map((c) => esc(c.header)).join(',')];
    items.forEach((r) => {
      const row = toRow(r);
      lines.push(COLUMNS.map((c) => esc(row[c.key])).join(','));
    });
    // BOM so Excel opens UTF-8 names correctly
    return { filename: `mind-merge-2k27-registrations-${stamp}.csv`, contentType: 'text/csv; charset=utf-8', buffer: Buffer.from('\ufeff' + lines.join('\r\n'), 'utf8') };
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Mind Merge 2K27';
  wb.created = new Date();
  if (layout === 'by-event') {
    const events = await Event.find().sort({ order: 1 });
    addSheet(wb, 'All registrations', items);
    events.forEach((ev) => addSheet(wb, ev.name, items.filter((r) => String(r.event?.id) === String(ev._id))));
  } else {
    addSheet(wb, 'Registrations', items);
  }
  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  return {
    filename: `mind-merge-2k27-${layout === 'by-event' ? 'event-wise-lists' : 'registrations'}-${stamp}.xlsx`,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer,
  };
}

module.exports = { buildExport };
