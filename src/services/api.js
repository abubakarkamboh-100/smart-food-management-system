/**
 * Smart Food Management System — Centralized API Service
 * All backend communication goes through this module.
 * Base URL is read from VITE_API_BASE_URL env variable.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

// ─── Token helpers (per-tab session isolation via sessionStorage) ────────────
export const tokenStorage = {
  get: () => sessionStorage.getItem('sfms_token'),
  set: (token) => sessionStorage.setItem('sfms_token', token),
  remove: () => sessionStorage.removeItem('sfms_token'),
};

export const userStorage = {
  get: () => {
    try {
      const raw = sessionStorage.getItem('sfms_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  set: (user) => sessionStorage.setItem('sfms_user', JSON.stringify(user)),
  remove: () => sessionStorage.removeItem('sfms_user'),
};

// ─── Core fetch wrapper ───────────────────────────────────────────────────────
async function request(endpoint, options = {}) {
  const token = tokenStorage.get();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const config = {
    ...options,
    headers,
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, config);

  // If the server returns 401, clear credentials and redirect to login
  if (response.status === 401) {
    tokenStorage.remove();
    userStorage.remove();
    window.dispatchEvent(new CustomEvent('sfms:unauthorized'));
    throw new Error('Session expired. Please log in again.');
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      data?.detail ||
      (Array.isArray(data?.detail)
        ? data.detail.map((e) => e.msg).join('; ')
        : null) ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

// Shorthand helpers
const get = (url, opts) => request(url, { method: 'GET', ...opts });
const post = (url, body, opts) =>
  request(url, { method: 'POST', body: JSON.stringify(body), ...opts });
const put = (url, body, opts) =>
  request(url, { method: 'PUT', body: JSON.stringify(body), ...opts });
const patch = (url, body, opts) =>
  request(url, { method: 'PATCH', body: JSON.stringify(body), ...opts });
const del = (url, opts) => request(url, { method: 'DELETE', ...opts });

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const auth = {
  /**
   * Register a new user.
   * @param {object} data - { full_name, email, phone, password, role }
   */
  register: (data) => post('/api/auth/register', data),

  /**
   * Login — returns { access_token, token_type, user }
   * FastAPI OAuth2 expects form-encoded body for /token; we use JSON /login.
   */
  login: async (email, password) => {
    // Send as form data for OAuth2PasswordRequestForm compatibility
    const formData = new URLSearchParams();
    formData.append('username', email);
    formData.append('password', password);

    const response = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData.toString(),
    });

    if (response.status === 401) {
      throw new Error('Invalid email or password.');
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.detail || 'Login failed.');
    }
    return data;
  },

  /** Get current authenticated user profile */
  me: () => get('/api/auth/me'),
};

// ─── Users / Profiles ─────────────────────────────────────────────────────────
export const users = {
  getProfile: () => get('/api/users/me'),
  updateProfile: (data) => patch('/api/users/me', data),
  getProviderProfile: () => get('/api/users/me/provider-profile'),
  updateProviderProfile: (data) => patch('/api/users/me/provider-profile', data),
  getNgoProfile: () => get('/api/users/me/ngo-profile'),
  updateNgoProfile: (data) => patch('/api/users/me/ngo-profile', data),
  getNgoPreferences: () => get('/api/users/me/ngo-preferences'),
  addNgoPreference: (data) => post('/api/users/me/ngo-preferences', data),
};

// ─── Food Items ───────────────────────────────────────────────────────────────
export const food = {
  /** List food items. Params: skip, limit, status, category, search */
  list: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/food/${qs ? '?' + qs : ''}`);
  },

  /** Provider's own food items */
  my: () => get('/api/food/my'),

  /** Get a single food item by ID */
  get: (id) => get(`/api/food/${id}`),

  /** Create a new food item (Food Provider only) */
  create: (data) => post('/api/food/', data),

  /** Update a food item */
  update: (id, data) => put(`/api/food/${id}`, data),

  /** Delete a food item */
  delete: (id) => del(`/api/food/${id}`),

  /** Log an inventory transaction */
  logTransaction: (foodId, data) => post(`/api/food/${foodId}/transactions`, data),
};

// ─── Surplus Food ─────────────────────────────────────────────────────────────
export const surplus = {
  /** List surplus food */
  list: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/surplus/${qs ? '?' + qs : ''}`);
  },

  /** Get a single surplus listing */
  get: (id) => get(`/api/surplus/${id}`),

  /** Create surplus listing from a food item */
  create: (data) => post('/api/surplus/', data),

  /**
   * Run intelligent food matching for a surplus listing.
   * @param {number} surplusId
   * @param {object} params - { algorithm?, max_km? }
   */
  match: (surplusId, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/surplus/${surplusId}/match${qs ? '?' + qs : ''}`);
  },
};

// ─── Donation Requests ────────────────────────────────────────────────────────
export const donations = {
  /** Create a donation request (NGO) */
  create: (data) => post('/api/donations/', data),

  /** List NGO's own donation requests */
  my: () => get('/api/donations/my'),

  /** List Provider's incoming donation requests */
  incoming: () => get('/api/donations/incoming'),

  /**
   * Provider decision on a donation request.
   * @param {number} id - Donation request ID
   * @param {'approve'|'reject'} action
   * @param {string} [rejection_reason]
   */
  decide: (id, action, rejection_reason = null) =>
    post(`/api/donations/${id}/decision`, { action, rejection_reason }),

  /** NGO cancels their own pending request */
  cancel: (id) => post(`/api/donations/${id}/cancel`, {}),
};

// ─── Pickup & Delivery ────────────────────────────────────────────────────────
export const pickup = {
  /** List pickup schedules (Provider / NGO) */
  schedules: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/pickup/schedules${qs ? '?' + qs : ''}`);
  },

  /** Create a pickup schedule */
  createSchedule: (data) => post('/api/pickup/schedules', data),

  /** List delivery tasks (Volunteer sees available + assigned) */
  tasks: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/pickup/tasks${qs ? '?' + qs : ''}`);
  },

  /** Volunteer accepts a delivery task */
  accept: (taskId) => post(`/api/pickup/tasks/${taskId}/accept`, {}),

  /** Volunteer updates delivery status */
  updateStatus: (taskId, status, notes = null) =>
    patch(`/api/pickup/tasks/${taskId}/status`, { status, notes }),

  /** NGO confirms delivery receipt */
  confirm: (taskId, data) => post(`/api/pickup/tasks/${taskId}/confirm`, data),

  /** Route optimization for Volunteers & Admin */
  optimizeRoute: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/pickup/route-optimization${qs ? '?' + qs : ''}`);
  },
};

// ─── Notifications ────────────────────────────────────────────────────────────
export const notifications = {
  list: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/notifications${qs ? '?' + qs : ''}`);
  },
  markRead: (id) => patch(`/api/notifications/${id}/read`, {}),
  markAllRead: () => patch('/api/notifications/read-all', {}),
};

// ─── Admin ────────────────────────────────────────────────────────────────────
export const admin = {
  stats: () => get('/api/admin/stats'),
  users: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/admin/users${qs ? '?' + qs : ''}`);
  },
  updateUser: (id, data) => patch(`/api/admin/users/${id}`, data),
  pendingOrgVerifications: () => get('/api/admin/verifications/orgs'),
  decideOrgVerification: (orgId, action) =>
    patch(`/api/admin/verifications/orgs/${orgId}`, { action }),
  decideDonorVerification: (donorId, action) =>
    patch(`/api/admin/verifications/providers/${donorId}`, { action }),
  foodItems: () => get('/api/admin/food'),
  removeFood: (id) => del(`/api/admin/food/${id}`),
  complaints: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/admin/complaints${qs ? '?' + qs : ''}`);
  },
  updateComplaint: (id, data) => patch(`/api/admin/complaints/${id}`, data),
  auditLogs: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/admin/audit-logs${qs ? '?' + qs : ''}`);
  },
};

// ─── Analytics & Impact ───────────────────────────────────────────────────────
export const analytics = {
  /** Admin analytics overview with optional period filter */
  overview: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/analytics/overview${qs ? '?' + qs : ''}`);
  },
  /** Food impact metrics (role-scoped) */
  impact: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/analytics/impact${qs ? '?' + qs : ''}`);
  },
  /** Food demand prediction */
  demandPrediction: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/analytics/demand-prediction${qs ? '?' + qs : ''}`);
  },
  /** Matching algorithm comparison */
  matchingComparison: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/api/analytics/matching-comparison${qs ? '?' + qs : ''}`);
  },
  /** Map data (providers, NGOs, surplus locations) */
  mapData: () => get('/api/analytics/map-data'),
};

// ─── Reports ──────────────────────────────────────────────────────────────────
export const reports = {
  /**
   * Download a report.
   * @param {string} reportType - 'donations'|'distribution'|'expiry'|'ngo-activity'|'provider-activity'|'volunteer-delivery'|'impact'|'matching-comparison'
   * @param {'csv'|'pdf'} format
   */
  download: async (reportType, format = 'csv') => {
    const token = tokenStorage.get();
    const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
    const response = await fetch(
      `${BASE_URL}/api/reports/${reportType}?format=${format}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.detail || `Report download failed (${response.status})`);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sfms_${reportType}_report.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};

// ─── Health check ─────────────────────────────────────────────────────────────
export const health = {
  ping: () => get('/api/health'),
};

export default {
  auth,
  users,
  food,
  surplus,
  donations,
  pickup,
  notifications,
  admin,
  analytics,
  reports,
  health,
};
