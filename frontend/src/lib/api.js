import axios from 'axios';

const BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('nexgen_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 → logout
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('nexgen_token');
      localStorage.removeItem('nexgen_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ── Auth ────────────────────────────────────────────────────────────
export const authAPI = {
  login: (email, password) => {
  const params = new URLSearchParams();
  params.append("username", email);   // ⚠️ MUST be username
  params.append("password", password);

  return api.post("/api/auth/login", params, {
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });
},
  me: () => api.get('/api/auth/me'),
  register: (data) => api.post('/api/auth/register', data),
};

// ── Logs ────────────────────────────────────────────────────────────
export const logsAPI = {
  list: (params) => api.get('/api/logs/', { params }),
  stats: () => api.get('/api/logs/stats'),
  get: (id) => api.get(`/api/logs/${id}`),
  ingest: (body) => api.post('/api/logs/ingest', body),
};

// ── Alerts ──────────────────────────────────────────────────────────
export const alertsAPI = {
  list: (params) => api.get('/api/alerts/', { params }),
  stats: () => api.get('/api/alerts/stats'),
  get: (id) => api.get(`/api/alerts/${id}`),
  updateStatus: (id, status, note) =>
    api.patch(`/api/alerts/${id}/status`, { status, note }),
  delete: (id) => api.delete(`/api/alerts/${id}`),
};

// ── Reports ─────────────────────────────────────────────────────────
export const reportsAPI = {
  list: (params) => api.get('/api/reports/', { params }),
  get: (id) => api.get(`/api/reports/${id}`),
  generate: (body) => api.post('/api/reports/generate', body),
};

// ── Copilot ─────────────────────────────────────────────────────────
export const copilotAPI = {
  ask: (question, context) =>
    api.post('/api/copilot/ask', { question, context }),
};

// ── Attack Graph ─────────────────────────────────────────────────────
export const graphAPI = {
  get: () => api.get('/api/graph/'),
  stats: () => api.get('/api/graph/stats'),
};

// ── Health ──────────────────────────────────────────────────────────
export const healthAPI = {
  check: () => api.get('/health'),
  simulatorStatus: () => api.get('/api/simulator/status'),
  simulatorStart: () => api.post('/api/simulator/start'),
  simulatorStop: () => api.post('/api/simulator/stop'),
};

export default api;
