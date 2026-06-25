/**
 * Authentication module.
 * Manages JWT token, user session, and navbar state.
 */

const Auth = {
  TOKEN_KEY: 'token',
  USER_KEY: 'user',

  /**
   * Store token and user data after login/register.
   */
  setSession(token, user) {
    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
  },

  /**
   * Clear session on logout.
   */
  clearSession() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  },

  /**
   * Check if user is logged in.
   */
  isLoggedIn() {
    return !!localStorage.getItem(this.TOKEN_KEY);
  },

  /**
   * Get current user object from localStorage.
   */
  getUser() {
    const raw = localStorage.getItem(this.USER_KEY);
    return raw ? JSON.parse(raw) : null;
  },

  /**
   * Check if current user is admin.
   */
  isAdmin() {
    const user = this.getUser();
    return user && user.role === 'admin';
  },

  /**
   * Require authentication — redirect to login if not logged in.
   * @param {boolean} adminOnly - Require admin role
   */
  requireAuth(adminOnly = false) {
    if (!this.isLoggedIn()) {
      window.location.href = '/login.html';
      return false;
    }
    if (adminOnly && !this.isAdmin()) {
      Toast.show('Access denied. Admin privileges required.', 'error');
      window.location.href = '/';
      return false;
    }
    return true;
  },

  /**
   * Update navbar links based on auth state.
   */
  updateNavbar() {
    const loggedIn = this.isLoggedIn();
    const user = this.getUser();

    const show = (id) => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('hidden');
    };
    const hide = (id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    };

    if (loggedIn) {
      hide('navLogin');
      hide('navAdminLogin');
      hide('navRegister');
      show('navLogout');
      show('navBookings');

      if (user && user.role === 'admin') {
        show('navAdmin');
      }
    } else {
      show('navLogin');
      show('navAdminLogin');
      show('navRegister');
      hide('navLogout');
      hide('navBookings');
      hide('navAdmin');
    }

    // Logout handler
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.clearSession();
        Toast.show('Logged out successfully', 'success');
        setTimeout(() => { window.location.href = '/'; }, 800);
      });
    }
  },
};

// Auto-update navbar on every page
document.addEventListener('DOMContentLoaded', () => {
  Auth.updateNavbar();
});
