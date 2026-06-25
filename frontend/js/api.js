/**
 * API utility module.
 * Handles all HTTP requests to the backend API.
 */

const API = {
  BASE_URL: '/api',

  /**
   * Get stored JWT token from localStorage.
   */
  getToken() {
    return localStorage.getItem('token');
  },

  /**
   * Build request headers with optional auth token.
   */
  getHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const token = this.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  },

  /**
   * Core fetch wrapper with error handling.
   * @param {string} method - HTTP method
   * @param {string} endpoint - API endpoint (without /api prefix)
   * @param {object} [body] - Request body
   * @returns {Promise<object>} Parsed JSON response
   */
  async request(method, endpoint, body = null) {
    const options = {
      method,
      headers: this.getHeaders(),
    };

    if (body && ['POST', 'PUT', 'PATCH'].includes(method)) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(`${this.BASE_URL}${endpoint}`, options);
    const data = await response.json();

    if (!response.ok || !data.success) {
      const error = new Error(data.message || 'Request failed');
      error.status = response.status;
      error.errors = data.errors;
      throw error;
    }

    return data;
  },

  get(endpoint) {
    return this.request('GET', endpoint);
  },

  post(endpoint, body) {
    return this.request('POST', endpoint, body);
  },

  put(endpoint, body) {
    return this.request('PUT', endpoint, body);
  },

  delete(endpoint) {
    return this.request('DELETE', endpoint);
  },

  /** Show global loading overlay */
  showLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.classList.add('active');
  },

  /** Hide global loading overlay */
  hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.classList.remove('active');
  },
};

/**
 * Toast notification system.
 */
const Toast = {
  container: null,

  init() {
    this.container = document.getElementById('toastContainer');
  },

  /**
   * Show a toast notification.
   * @param {string} message
   * @param {'success'|'error'|'warning'|'info'} type
   * @param {number} duration - Auto-dismiss in ms
   */
  show(message, type = 'info', duration = 4000) {
    if (!this.container) this.init();
    if (!this.container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${message}</span>`;
    this.container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },
};

/**
 * Modal utility helpers.
 */
const Modal = {
  open(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  },

  close(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  },

  init() {
    // Close modals on overlay click or close button
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.classList.remove('active');
      });
    });

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Modal.close(btn.dataset.close);
      });
    });

    document.querySelectorAll('.modal-close').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.closest('.modal-overlay').classList.remove('active');
      });
    });
  },
};

// Initialize modal handlers on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  Modal.init();
  Toast.init();

  // Mobile menu toggle
  const menuToggle = document.getElementById('menuToggle');
  const navbarNav = document.getElementById('navbarNav');
  if (menuToggle && navbarNav) {
    menuToggle.addEventListener('click', () => {
      navbarNav.classList.toggle('open');
    });
  }
});

/**
 * Format a date string for display.
 * @param {string|Date} date
 * @returns {string}
 */
function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Get status badge HTML.
 * @param {string} status
 * @returns {string}
 */
function statusBadge(status) {
  return `<span class="badge badge-${status}">${status}</span>`;
}
