const BASE = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'mm_admin_token';

export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors || {};
  }
}

export const auth = {
  get: () => {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  isRemembered: () => {
    try {
      return Boolean(localStorage.getItem(TOKEN_KEY));
    } catch {
      return false;
    }
  },
  set: (t, remember = false) => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
      if (remember) localStorage.setItem(TOKEN_KEY, t);
      else sessionStorage.setItem(TOKEN_KEY, t);
    } catch {
      /* storage unavailable */
    }
  },
  clear: () => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage unavailable */
    }
  },
};

async function request(path, { method = 'GET', body, admin = false, blob = false } = {}) {
  const headers = {};
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body && !isFormData) headers['Content-Type'] = 'application/json';
  if (admin && auth.get()) headers.Authorization = `Bearer ${auth.get()}`;
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your internet connection and try again.', 0);
  }
  if (!res.ok) {
    let data = {};
    try { data = await res.json(); } catch { /* not JSON */ }
    if (res.status === 401 && admin) {
      auth.clear();
      window.dispatchEvent(new Event('mm:signed-out'));
    }
    throw new ApiError(data.message || `Request failed (${res.status}).`, res.status, data.errors);
  }
  if (blob) {
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = /filename="?([^"]+)"?/.exec(disposition);
    return { blob: await res.blob(), filename: match ? match[1] : 'download' };
  }
  return res.json();
}

export const api = {
  config: () => request('/public/config'),
  events: () => request('/public/events'),
  event: (slug) => request(`/public/events/${encodeURIComponent(slug)}`),
  initiatePayment: (body) => request('/public/payment/initiate', { method: 'POST', body }),
  register: (body) => request('/public/registrations', { method: 'POST', body }),
  paymentStatus: (body) => request('/public/payment-status', { method: 'POST', body }),
};

const qs = (params = {}) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const admin = {
  login: (email, password, rememberMe = false) =>
    request('/admin/auth/login', { method: 'POST', body: { email, password, rememberMe } }),
  logout: () => request('/admin/auth/logout', { method: 'POST', admin: true }),
  me: () => request('/admin/auth/me', { admin: true }),
  forgotPassword: (email) => request('/admin/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (token, newPassword) =>
    request('/admin/auth/reset-password', { method: 'POST', body: { token, newPassword } }),
  stats: () => request('/admin/stats', { admin: true }),
  colleges: () => request('/admin/colleges', { admin: true }),
  registrations: (params) => request(`/admin/registrations${qs(params)}`, { admin: true }),
  setStatus: (id, status) => request(`/admin/registrations/${id}/status`, { method: 'PATCH', body: { status }, admin: true }),
  bulkStatus: (ids, status) => request('/admin/registrations/bulk-status', { method: 'POST', body: { ids, status }, admin: true }),
  setPayment: (studentId, status, note) => request(`/admin/students/${studentId}/payment`, { method: 'PATCH', body: { status, note }, admin: true }),
  payments: (params) => request(`/admin/payments${qs(params)}`, { admin: true }),
  approvePayment: (paymentId) => request(`/admin/payments/${paymentId}/approve`, { method: 'POST', admin: true }),
  rejectPayment: (paymentId, reason) => request(`/admin/payments/${paymentId}/reject`, { method: 'POST', body: { reason }, admin: true }),
  markManualReview: (paymentId, note) => request(`/admin/payments/${paymentId}/manual-review`, { method: 'POST', body: { note }, admin: true }),
  retryPaymentEmail: (paymentId) => request(`/admin/payments/${paymentId}/retry-email`, { method: 'POST', admin: true }),
  downloadReceipt: (paymentId) => admin.download(`/admin/payments/${paymentId}/receipt/download`),
  fetchScreenshotUrl: async (paymentId) => {
    const { blob } = await request(`/admin/payments/${paymentId}/screenshot`, { admin: true, blob: true });
    return URL.createObjectURL(blob);
  },
  issueCertificate: (regId) => request(`/admin/registrations/${regId}/certificate`, { method: 'POST', admin: true }),
  resendCertificate: (certId) => request(`/admin/certificates/${certId}/resend`, { method: 'POST', admin: true }),
  certStatus: () => request('/admin/certificates-manager/status', { admin: true }),
  uploadCertTemplate: (file) => {
    const fd = new FormData();
    fd.append('certificatePdf', file);
    return request('/admin/certificates-manager/template/upload', { method: 'POST', body: fd, admin: true });
  },
  updateCertConfig: (fields) =>
    request('/admin/certificates-manager/template/config', { method: 'PUT', body: { fields }, admin: true }),
  removeCertTemplate: () => request('/admin/certificates-manager/template', { method: 'DELETE', admin: true }),
  fetchCertTemplateBlob: async () => {
    const { blob } = await request('/admin/certificates-manager/template/pdf', { admin: true, blob: true });
    return blob;
  },
  certRecipients: (params) => request(`/admin/certificates-manager/recipients${qs(params)}`, { admin: true }),
  fetchSampleCertBlob: async (body) => {
    const { blob } = await request('/admin/certificates-manager/preview-sample', { method: 'POST', body, admin: true, blob: true });
    return blob;
  },
  downloadSampleCert: async (body) => {
    const { blob, filename } = await request('/admin/certificates-manager/preview-sample?download=1', {
      method: 'POST',
      body,
      admin: true,
      blob: true,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  sendCertTestEmail: (body) => request('/admin/certificates-manager/test-email', { method: 'POST', body, admin: true }),
  startCertDistribution: (body) => request('/admin/certificates-manager/distribute', { method: 'POST', body, admin: true }),
  retryFailedCerts: (body) => request('/admin/certificates-manager/retry-failed', { method: 'POST', body: body || {}, admin: true }),
  certHistory: (params) => request(`/admin/certificates-manager/history${qs(params)}`, { admin: true }),
  resendSingleCertDistribution: (id) =>
    request(`/admin/certificates-manager/history/${id}/resend`, { method: 'POST', body: { confirmResend: true }, admin: true }),
  downloadCertDistributionPdf: (id) => admin.download(`/admin/certificates-manager/history/${id}/download`),
  exportCertHistoryCsv: (params) => admin.download('/admin/certificates-manager/history/export', params),
  events: () => request('/admin/events', { admin: true }),
  createEvent: (body) => request('/admin/events', { method: 'POST', body, admin: true }),
  updateEvent: (id, body) => request(`/admin/events/${id}`, { method: 'PUT', body, admin: true }),
  download: async (path, params) => {
    const { blob, filename } = await request(`${path}${qs(params)}`, { admin: true, blob: true });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
