const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

// Access token stored strictly in memory (never localStorage) to prevent XSS theft.
let inMemoryAccessToken = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

async function rawFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'AuraCare-SPA',
    ...(options.headers || {}),
  };

  if (inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include', // Sends HttpOnly refresh cookie automatically
  });
}

let refreshPromise = null;

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'AuraCare-SPA',
      },
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json();
        setAccessToken(data.accessToken);
        return data;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}, allowRetry = true) {
  let response = await rawFetch(path, options);

  if (response.status === 401 && allowRetry && !path.startsWith('/auth/login')) {
    const refreshed = await refreshSession();
    if (refreshed?.accessToken) {
      response = await rawFetch(path, options);
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const error = new Error(data?.message || data?.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = data?.code;
    error.details = data?.details;
    throw error;
  }

  return data;
}

export const api = {
  // Auth
  restoreSession: () => refreshSession(),
  login: (body) => apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(body) }, false),
  register: (body) => apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(body) }, false),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }, false),
  me: () => apiRequest('/auth/me'),
  changePassword: (body) =>
    apiRequest('/auth/change-password', { method: 'POST', body: JSON.stringify(body) }),
  logoutAllDevices: () => apiRequest('/auth/logout-all', { method: 'POST' }),

  // Public & Patient Booking
  getDepartments: () => apiRequest('/departments'),
  getDoctors: (params = {}) => {
    const q = new URLSearchParams();
    if (params.departmentId) q.set('departmentId', params.departmentId);
    if (params.search) q.set('search', params.search);
    if (params.includeInactive) q.set('includeInactive', 'true');
    const qs = q.toString();
    return apiRequest(`/doctors${qs ? `?${qs}` : ''}`);
  },
  getDoctorSlots: (doctorId, date) =>
    apiRequest(`/doctors/${doctorId}/slots?date=${encodeURIComponent(date)}`),
  getAppointments: (params = {}) => {
    const q = new URLSearchParams();
    if (params.status) q.set('status', params.status);
    if (params.search) q.set('search', params.search);
    const qs = q.toString();
    return apiRequest(`/appointments${qs ? `?${qs}` : ''}`);
  },
  createAppointment: (body) =>
    apiRequest('/appointments', { method: 'POST', body: JSON.stringify(body) }),
  updateAppointmentStatus: (id, status) =>
    apiRequest(`/appointments/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  sendAppointmentReminder: (id) =>
    apiRequest(`/appointments/${id}/remind`, { method: 'POST' }),

  // AI Chatbot
  sendChatMessage: (body) =>
    apiRequest('/chat/message', { method: 'POST', body: JSON.stringify(body) }),
  getChatPolicy: () => apiRequest('/chat/policy'),

  // Admin CRUD & Governance
  getAdminStats: () => apiRequest('/admin/stats'),
  createDepartment: (body) =>
    apiRequest('/departments', { method: 'POST', body: JSON.stringify(body) }),
  updateDepartment: (id, body) =>
    apiRequest(`/departments/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteDepartment: (id) => apiRequest(`/departments/${id}`, { method: 'DELETE' }),

  createDoctor: (body) =>
    apiRequest('/doctors', { method: 'POST', body: JSON.stringify(body) }),
  updateDoctor: (id, body) =>
    apiRequest(`/doctors/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteDoctor: (id) => apiRequest(`/doctors/${id}`, { method: 'DELETE' }),

  getGovernance: () => apiRequest('/admin/governance'),
  updateGovernance: (body) =>
    apiRequest('/admin/governance', { method: 'PATCH', body: JSON.stringify(body) }),
  getWhatsAppLogs: () => apiRequest('/admin/whatsapp-logs'),
  getAuditLogs: () => apiRequest('/admin/audit-logs'),
};
