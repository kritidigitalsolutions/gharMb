/**
 * Global Base URL Configuration (Without /api)
 * - Local: http://localhost:5001
 * - Deployment: https://server.gharmb.com
 */

export const getBaseUrl = () => {
  // 1. Explicit environment variable (from .env or Vercel)
  if (import.meta.env.VITE_API_URL) {
    const raw = import.meta.env.VITE_API_URL.trim().replace(/\/+$/, '');
    // Strip trailing /api if entered by mistake
    return raw.replace(/\/api$/, '');
  }

  // 2. Local browser environment detection
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLanHost = /^(?:127\.|192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host);
    if (host === 'localhost' || host === '[::1]' || isLanHost) {
      return 'http://' + host + ':5001';
    }
    if (host.includes('gharmb.com')) {
      return 'https://server.gharmb.com';
    }
  }

  // 3. Live deployment backend URL
  return 'https://server.gharmb.com';
};

export const BASE_URL = getBaseUrl();
export const API_BASE_URL = `${BASE_URL}/api`;
export const DEFAULT_PUBLIC_CITY = 'Mumbai';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.company.gharmb';
export default BASE_URL;
