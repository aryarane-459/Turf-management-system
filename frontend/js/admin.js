/**
 * Admin dashboard module.
 * Handles turf CRUD, slot management, booking approval, and stats.
 */

const AdminPage = {
  currentTurfId: null,
  pendingBookingAction: null,

  getBookingEndTime(booking) {
    if (booking.hours && booking.slotId?.startTime) {
      const [h, m] = booking.slotId.startTime.split(':').map(Number);
      const total = h * 60 + m + booking.hours * 60;
      return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    }
    return booking.slotId?.endTime || '—';
  },

  /**
   * Initialize admin dashboard.
   */
  async init() {
    if (!Auth.requireAuth(true)) return;
    Auth.updateNavbar();

    this.initTabs();
    this.initModals();
    await this.loadDashboard();
  },

  /**
   * Tab navigation between dashboard sections.
   */
  initTabs() {
    document.querySelectorAll('.admin-sidebar .nav-link').forEach((link) => {
      link.addEventListener('click', async (e) => {
        e.preventDefault();
        const tab = link.dataset.tab;

        document.querySelectorAll('.admin-sidebar .nav-link').forEach((l) => l.classList.remove('active'));
        link.classList.add('active');

        document.querySelectorAll('.tab-content').forEach((t) => t.classList.remove('active'));
        document.getElementById(`tab-${tab}`).classList.add('active');

        switch (tab) {
          case 'dashboard': await this.loadDashboard(); break;
          case 'turfs': await this.loadTurfs(); break;
          case 'slots': await this.loadSlots(); break;
          case 'bookings': await this.loadBookings(); break;
        }
      });
    });
  },

  /**
   * Initialize modal button handlers.
   */
  initModals() {
    document.getElementById('addTurfBtn')?.addEventListener('click', () => {
      this.currentTurfId = null;
      document.getElementById('turfModalTitle').textContent = 'Add Turf';
      document.getElementById('turfForm').reset();
      Modal.open('turfModal');
    });

    document.getElementById('saveTurfBtn')?.addEventListener('click', () => this.saveTurf());

    document.getElementById('addSlotBtn')?.addEventListener('click', async () => {
      await this.populateTurfSelect();
      document.getElementById('slotForm').reset();
      document.getElementById('slotDate').min = new Date().toISOString().split('T')[0];
      Modal.open('slotModal');
    });

    document.getElementById('saveSlotBtn')?.addEventListener('click', () => this.saveSlot());
  },

  // ─── Dashboard ───────────────────────────────────────────────────

  async loadDashboard() {
    const grid = document.getElementById('statsGrid');
    try {
      const res = await API.get('/admin/dashboard');
      const { totalUsers, totalBookings, totalTurfs, pendingBookings } = res.data.stats;

      grid.innerHTML = `
        <div class="stat-card">
          <div class="stat-icon users">👥</div>
          <div><div class="stat-value">${totalUsers}</div><div class="stat-label">Total Users</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon bookings">📋</div>
          <div><div class="stat-value">${totalBookings}</div><div class="stat-label">Total Bookings</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon turfs">🏟️</div>
          <div><div class="stat-value">${totalTurfs}</div><div class="stat-label">Active Turfs</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon pending">⏳</div>
          <div><div class="stat-value">${pendingBookings}</div><div class="stat-label">Pending Approval</div></div>
        </div>`;
    } catch (err) {
      grid.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  // ─── Turfs Management ──────────────────────────────────────────────

  async loadTurfs() {
    const container = document.getElementById('adminTurfsList');
    try {
      const res = await API.get('/admin/turfs');
      const turfs = res.data.turfs;

      if (turfs.length === 0) {
        container.innerHTML = '<div class="empty-state"><div class="icon">🏟️</div><p>No turfs yet. Add your first turf!</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr><th>Name</th><th>Location</th><th>Price/hr</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${turfs.map((t) => `
                <tr>
                  <td><strong>${t.name}</strong></td>
                  <td>${t.location}</td>
                  <td>₹${t.pricePerHour}</td>
                  <td>${t.isActive ? '<span class="badge badge-approved">Active</span>' : '<span class="badge badge-cancelled">Inactive</span>'}</td>
                  <td class="flex gap-1">
                    <button class="btn btn-ghost btn-sm" onclick="AdminPage.editTurf('${t._id}')">Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="AdminPage.deleteTurf('${t._id}', '${t.name}')">Delete</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  async editTurf(id) {
    try {
      const res = await API.get('/admin/turfs');
      const turf = res.data.turfs.find((t) => t._id === id);
      if (!turf) return;

      this.currentTurfId = id;
      document.getElementById('turfModalTitle').textContent = 'Edit Turf';
      document.getElementById('turfName').value = turf.name;
      document.getElementById('turfLocation').value = turf.location;
      document.getElementById('turfDescription').value = turf.description;
      document.getElementById('turfPrice').value = turf.pricePerHour;
      document.getElementById('turfImages').value = (turf.images || []).join(', ');
      Modal.open('turfModal');
    } catch (err) {
      Toast.show(err.message, 'error');
    }
  },

  async saveTurf() {
    const name = document.getElementById('turfName').value.trim();
    const location = document.getElementById('turfLocation').value.trim();
    const description = document.getElementById('turfDescription').value.trim();
    const pricePerHour = Number(document.getElementById('turfPrice').value);
    const imagesRaw = document.getElementById('turfImages').value.trim();
    const images = imagesRaw ? imagesRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];

    if (!name || !location || !description || isNaN(pricePerHour)) {
      Toast.show('Please fill all required fields', 'warning');
      return;
    }

    API.showLoading();
    try {
      const payload = { name, location, description, pricePerHour, images };

      if (this.currentTurfId) {
        await API.put(`/admin/turfs/${this.currentTurfId}`, payload);
        Toast.show('Turf updated successfully', 'success');
      } else {
        await API.post('/admin/turfs', payload);
        Toast.show('Turf created successfully', 'success');
      }

      Modal.close('turfModal');
      await this.loadTurfs();
    } catch (err) {
      Toast.show(err.message, 'error');
    } finally {
      API.hideLoading();
    }
  },

  async deleteTurf(id, name) {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    API.showLoading();
    try {
      await API.delete(`/admin/turfs/${id}`);
      Toast.show('Turf deleted successfully', 'success');
      await this.loadTurfs();
    } catch (err) {
      Toast.show(err.message, 'error');
    } finally {
      API.hideLoading();
    }
  },

  // ─── Slots Management ────────────────────────────────────────────

  async populateTurfSelect() {
    const select = document.getElementById('slotTurfId');
    try {
      const res = await API.get('/admin/turfs');
      const activeTurfs = res.data.turfs.filter((t) => t.isActive);
      select.innerHTML = activeTurfs.map((t) => `<option value="${t._id}">${t.name} — ${t.location}</option>`).join('');
    } catch (err) {
      Toast.show(err.message, 'error');
    }
  },

  async loadSlots() {
    const container = document.getElementById('adminSlotsList');
    try {
      const res = await API.get('/admin/slots');
      const slots = res.data.slots;

      if (slots.length === 0) {
        container.innerHTML = '<div class="empty-state"><div class="icon">📅</div><p>No slots created yet.</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr><th>Turf</th><th>Date</th><th>Time</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${slots.map((s) => `
                <tr>
                  <td>${s.turfId?.name || '—'}</td>
                  <td>${formatDate(s.date)}</td>
                  <td>${s.startTime} - ${s.endTime}</td>
                  <td>${s.isBooked ? '<span class="badge badge-rejected">Booked</span>' : '<span class="badge badge-approved">Available</span>'}</td>
                  <td>
                    ${!s.isBooked ? `<button class="btn btn-danger btn-sm" onclick="AdminPage.deleteSlot('${s._id}')">Delete</button>` : '—'}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  async saveSlot() {
    const turfId = document.getElementById('slotTurfId').value;
    const date = document.getElementById('slotDate').value;
    const startTime = document.getElementById('slotStartTime').value;
    const endTime = document.getElementById('slotEndTime').value;

    if (!turfId || !date || !startTime || !endTime) {
      Toast.show('Please fill all fields', 'warning');
      return;
    }

    API.showLoading();
    try {
      await API.post('/admin/slots', { turfId, date, startTime, endTime });
      Modal.close('slotModal');
      Toast.show('Slot created successfully', 'success');
      await this.loadSlots();
    } catch (err) {
      Toast.show(err.message, 'error');
    } finally {
      API.hideLoading();
    }
  },

  async deleteSlot(id) {
    if (!confirm('Delete this slot?')) return;
    API.showLoading();
    try {
      await API.delete(`/admin/slots/${id}`);
      Toast.show('Slot deleted', 'success');
      await this.loadSlots();
    } catch (err) {
      Toast.show(err.message, 'error');
    } finally {
      API.hideLoading();
    }
  },

  // ─── Bookings Management ─────────────────────────────────────────

  async loadBookings() {
    const container = document.getElementById('adminBookingsList');
    try {
      const res = await API.get('/admin/bookings');
      const bookings = res.data.bookings;

      if (bookings.length === 0) {
        container.innerHTML = '<div class="empty-state"><div class="icon">📋</div><p>No bookings yet.</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr>
                <th>User</th><th>Turf</th><th>Date</th><th>Time</th><th>Duration</th>
                <th>Price</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${bookings.map((b) => `
                <tr>
                  <td>
                    <strong>${b.userId?.name || '—'}</strong><br>
                    <small class="text-muted">${b.userId?.email || ''}</small>
                  </td>
                  <td>${b.turfId?.name || '—'}</td>
                  <td>${b.slotId?.date ? formatDate(b.slotId.date) : '—'}</td>
                  <td>${b.slotId ? `${b.slotId.startTime} - ${AdminPage.getBookingEndTime(b)}` : '—'}</td>
                  <td>${b.hours || 1} hr${(b.hours || 1) > 1 ? 's' : ''}</td>
                  <td>₹${b.totalPrice}</td>
                  <td>${statusBadge(b.bookingStatus)}</td>
                  <td>
                    ${
                      b.bookingStatus === 'pending'
                        ? `<div class="flex gap-1">
                            <button class="btn btn-primary btn-sm" onclick="AdminPage.updateBookingStatus('${b._id}', 'approved')">Approve</button>
                            <button class="btn btn-danger btn-sm" onclick="AdminPage.updateBookingStatus('${b._id}', 'rejected')">Reject</button>
                          </div>`
                        : '—'
                    }
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  async updateBookingStatus(bookingId, status) {
    const action = status === 'approved' ? 'approve' : 'reject';
    if (!confirm(`Are you sure you want to ${action} this booking?`)) return;

    API.showLoading();
    try {
      await API.put(`/admin/bookings/${bookingId}/status`, { status });
      Toast.show(`Booking ${status} successfully`, 'success');
      await this.loadBookings();
      await this.loadDashboard();
    } catch (err) {
      Toast.show(err.message, 'error');
    } finally {
      API.hideLoading();
    }
  },
};

// Auto-init on admin dashboard page
document.addEventListener('DOMContentLoaded', () => {
  if (document.querySelector('.admin-layout')) {
    AdminPage.init();
  }
});
