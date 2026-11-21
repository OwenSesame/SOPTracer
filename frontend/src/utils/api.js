import axios from 'axios';

/**
 * Resolves the Backend API Base URL dynamically.
 * Priority:
 * 1. Explicit environment variable: VITE_API_URL
 * 2. If accessing via localhost: http://localhost:5000
 * 3. If accessing via custom domain or LAN IP: dynamically matches protocol and host with port 5000
 */
export const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/$/, '');
  }
  if (import.meta.env.PROD) return '';
  
  if (typeof window !== 'undefined') {
    const { protocol, hostname, port } = window.location;
    // If on a domain without explicit development port (e.g. Cloudflare tunnel or reverse proxy)
    if ((!port || port === '80' || port === '443') && hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return '';
    }
    // Default to port 5000 on the same host for local / LAN dev
    return `${protocol}//${hostname}:5000`;
  }
  
  return 'http://localhost:5000';
};

export const API_BASE_URL = getApiBaseUrl();

/**
 * Normalizes uploaded image/document paths from backend and preserves static frontend assets.
 * - Frontend assets (/assets/..., /img/..., /info/...) are preserved as relative paths.
 * - Backend uploads (/uploads/...) are dynamically routed to the backend API host.
 * - Stored absolute localhost URLs from database are dynamically rewritten to the active host.
 */
export const resolveFileUrl = (filePath) => {
  if (!filePath) return '';
  let cleanPath = filePath.replace(/\\/g, '/').trim();

  // Frontend public static assets (hosted by Vite / frontend webserver)
  if (
    cleanPath.startsWith('/assets/') || cleanPath.startsWith('assets/') ||
    cleanPath.startsWith('/img/') || cleanPath.startsWith('img/') ||
    cleanPath.startsWith('/info/') || cleanPath.startsWith('info/')
  ) {
    return cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  }

  // Rewrite legacy hardcoded localhost:5000 / 127.0.0.1 URLs from MongoDB to dynamic host
  if (cleanPath.includes('localhost:5000/')) {
    cleanPath = cleanPath.replace(/^https?:\/\/localhost:5000/, getApiBaseUrl());
  } else if (cleanPath.includes('127.0.0.1:5000/')) {
    cleanPath = cleanPath.replace(/^https?:\/\/127.0.0.1:5000/, getApiBaseUrl());
  }

  if (
    cleanPath.startsWith('http://') || 
    cleanPath.startsWith('https://') || 
    cleanPath.startsWith('data:') || 
    cleanPath.startsWith('blob:')
  ) {
    return cleanPath;
  }

  const base = getApiBaseUrl();
  const normalized = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  return base ? `${base}${normalized}` : normalized;
};

// Create a pre-configured Axios client
const api = axios.create({
  baseURL: API_BASE_URL
});

// Attach Authorization header automatically if token exists
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Global 401 Session Interceptor for API client instances
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const hadToken = localStorage.getItem('token');
      if (hadToken && !window.location.pathname.includes('/login')) {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('user');
        window.location.href = window.location.pathname.startsWith('/admin') ? '/admin/login?expired=1' : '/login?expired=1';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
