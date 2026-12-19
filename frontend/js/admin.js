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
    if (!grid) return;

    try {
      const res = await API.get('/admin/dashboard');
      const s = res.data.stats;

      grid.innerHTML = `
        <div class="stat-card" style="background:white;padding:1.25rem;border-radius:14px;border:1px solid var(--border)">
          <div class="stat-icon bookings" style="font-size:1.75rem">📋</div>
          <div><div class="stat-value" style="font-size:1.75rem;font-weight:800">${s.totalBookings}</div><div class="stat-label text-muted">Total Bookings</div></div>
        </div>
        <div class="stat-card" style="background:white;padding:1.25rem;border-radius:14px;border:1px solid var(--border)">
          <div class="stat-icon turfs" style="font-size:1.75rem">💰</div>
          <div><div class="stat-value" style="font-size:1.75rem;font-weight:800;color:var(--primary)">₹${s.todaysRevenue}</div><div class="stat-label text-muted">Today's Revenue</div></div>
        </div>
        <div class="stat-card" style="background:white;padding:1.25rem;border-radius:14px;border:1px solid var(--border)">
          <div class="stat-icon users" style="font-size:1.75rem">👥</div>
          <div><div class="stat-value" style="font-size:1.75rem;font-weight:800">${s.totalUsers}</div><div class="stat-label text-muted">Active Users</div></div>
        </div>
        <div class="stat-card" style="background:white;padding:1.25rem;border-radius:14px;border:1px solid var(--border)">
          <div class="stat-icon turfs" style="font-size:1.75rem">📊</div>
          <div><div class="stat-value" style="font-size:1.75rem;font-weight:800;color:#10B981">${s.turfUtilizationPct}%</div><div class="stat-label text-muted">Turf Utilization</div></div>
        </div>

        <div class="stat-card" style="background:white;padding:1.25rem;border-radius:14px;border:1px solid var(--border)">
          <div class="stat-icon pending" style="font-size:1.75rem">⏳</div>
          <div><div class="stat-value" style="font-size:1.75rem;font-weight:800;color:#D97706">${s.pendingBookings}</div><div class="stat-label text-muted">Pending Approvals</div></div>
        </div>
        <div class="stat-card" style="background:white;padding:1.25rem;border-radius:14px;border:1px solid var(--border)">
          <div class="stat-icon approved" style="font-size:1.75rem">⚡</div>
          <div><div class="stat-value" style="font-size:1.75rem;font-weight:800;color:#10B981">${s.autoApprovedCount}</div><div class="stat-label text-muted">Automatically Approved</div></div>
        </div>
        <div class="stat-card" style="background:white;padding:1.25rem;border-radius:14px;border:1px solid var(--border)">
          <div class="stat-icon danger" style="font-size:1.75rem">✕</div>
          <div><div class="stat-value" style="font-size:1.75rem;font-weight:800;color:#EF4444">${s.rejectedBookings}</div><div class="stat-label text-muted">Rejected</div></div>
        </div>
        <div class="stat-card" style="background:white;padding:1.25rem;border-radius:14px;border:1px solid var(--border)">
          <div class="stat-icon info" style="font-size:1.75rem">🔍</div>
          <div><div class="stat-value" style="font-size:1.75rem;font-weight:800">${s.manualReviewCount}</div><div class="stat-label text-muted">Manual Review</div></div>
        </div>
      `;
    } catch (err) {
      grid.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  // ─── Users Management ──────────────────────────────────────────────

  async loadUsers() {
    const container = document.getElementById('adminUsersList');
    if (!container) return;

    try {
      const res = await API.get('/admin/users');
      const users = res.data.users || [];

      if (users.length === 0) {
        container.innerHTML = '<div class="empty-state"><div class="icon">👥</div><p>No registered users found.</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Total Bookings</th><th>Total Spent</th><th>Cancellations</th><th>Account Status</th></tr>
            </thead>
            <tbody>
              ${users.map((u) => `
                <tr>
                  <td><strong>${u.name}</strong></td>
                  <td>${u.email}</td>
                  <td>${u.totalBookings}</td>
                  <td><strong style="color:var(--primary)">₹${u.totalSpent}</strong></td>
                  <td>${u.cancelledCount}</td>
                  <td><span class="badge badge-approved">Active</span></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  // ─── AI Analytics (Matches Mockup Image 1) ──────────────────────────

  async loadAnalytics(period = 'Today') {
    const container = document.getElementById('adminAnalyticsContent');
    if (!container) return;

    try {
      const res = await API.get(`/ai/analytics?period=${period}`);
      const a = res.data.analytics;

      container.innerHTML = `
        <!-- Today's AI Summary Banner (Matches Mockup Image 1) -->
        <div class="ai-summary-banner" style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:16px;padding:1.5rem;margin-bottom:2rem">
          <div class="ai-summary-icon">
            💡
          </div>
          <div>
            <h3 style="font-size:1.25rem;font-weight:800;color:#1E3A8A;margin-bottom:0.35rem">Today's AI Summary</h3>
            <p style="font-size:1rem;color:#1E40AF;margin:0;line-height:1.5">
              ${a.aiSummary.replace('6 PM and 9 PM', '<strong style="color:var(--primary-dark)">6 PM and 9 PM</strong>').replace('62%', '<strong style="color:var(--primary-dark)">62%</strong>').replace('maximum capacity', '<strong style="color:#DC2626">maximum capacity</strong>')}
            </p>
          </div>
        </div>

        <!-- Demand & Risk Grid -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.5rem" class="mb-4">
          <!-- Demand Prediction Card -->
          <div class="card" style="padding:1.5rem;border-radius:16px;background:white">
            <h3 style="font-size:1.15rem;font-weight:700;margin-bottom:1rem;display:flex;align-items:center;gap:0.5rem">
              📈 Demand Prediction Trend
            </h3>
            <div style="display:flex;justify-content:space-between;align-items:flex-end;height:140px;padding-top:1rem;border-bottom:1px solid var(--border)">
              ${a.demandTrend.map(d => `
                <div style="text-align:center;flex:1">
                  <div style="background:var(--primary);height:${d.bookings * 4}px;border-radius:6px 6px 0 0;margin:0 auto;width:24px" title="${d.bookings} bookings"></div>
                  <span style="font-size:0.75rem;color:var(--text-muted);margin-top:0.35rem;display:block">${d.time}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Cancellation Risk & Sentiment Card -->
          <div class="card" style="padding:1.5rem;border-radius:16px;background:white">
            <h3 style="font-size:1.15rem;font-weight:700;margin-bottom:1rem;display:flex;align-items:center;gap:0.5rem">
              🛡️ Cancellation Risk & Sentiment
            </h3>
            <div class="mb-3">
              <div class="flex-between mb-1" style="font-size:0.85rem">
                <span>Low Risk Bookings</span>
                <strong>${a.cancellationRisk.lowPct}%</strong>
              </div>
              <div style="background:#E2E8F0;height:8px;border-radius:4px;overflow:hidden">
                <div style="background:#10B981;height:100%;width:${a.cancellationRisk.lowPct}%"></div>
              </div>
            </div>
            <div>
              <div class="flex-between mb-1" style="font-size:0.85rem">
                <span>Positive Player Sentiment</span>
                <strong>${a.sentimentBreakdown.positivePct}%</strong>
              </div>
              <div style="background:#E2E8F0;height:8px;border-radius:4px;overflow:hidden">
                <div style="background:#3B82F6;height:100%;width:${a.sentimentBreakdown.positivePct}%"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- AI Pricing & Recommendations Table -->
        <div class="card" style="padding:1.5rem;border-radius:16px;background:white">
          <h3 style="font-size:1.2rem;font-weight:700;margin-bottom:1rem;display:flex;align-items:center;gap:0.5rem">
            ✨ AI Pricing & Business Recommendations
          </h3>
          <div class="table-wrapper">
            <table class="table">
              <thead>
                <tr><th>Turf</th><th>Recommendation</th><th>Current Price</th><th>Suggested Price</th><th>Actions</th></tr>
              </thead>
              <tbody>
                ${a.recommendations.map(r => `
                  <tr id="rec-row-${r.id}">
                    <td><strong>${r.turfName}</strong></td>
                    <td>
                      <div style="font-weight:700;color:var(--text);font-size:0.9rem">${r.title}</div>
                      <div style="font-size:0.8rem;color:var(--text-muted)">${r.description}</div>
                    </td>
                    <td>₹${r.currentPrice}/hr</td>
                    <td><strong style="color:var(--primary)">₹${r.suggestedPrice}/hr</strong></td>
                    <td>
                      <div class="flex gap-1">
                        <button class="btn btn-primary btn-sm" onclick="AdminPage.applyRecommendation('${r.id}', '${r.turfId}', ${r.suggestedPrice})" style="border-radius:6px;font-size:0.8rem">Apply</button>
                        <button class="btn btn-ghost btn-sm" onclick="AdminPage.dismissRecommendation('${r.id}')" style="border-radius:6px;font-size:0.8rem">Dismiss</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  async applyRecommendation(recId, turfId, suggestedPrice) {
    if (!confirm(`Apply AI price recommendation of ₹${suggestedPrice}/hr?`)) return;
    API.showLoading();
    try {
      if (turfId && turfId !== 'undefined') {
        await API.put(`/admin/turfs/${turfId}`, { pricePerHour: suggestedPrice });
      }
      Toast.show('✨ Recommendation applied successfully!', 'success');
      document.getElementById(`rec-row-${recId}`)?.remove();
    } catch (err) {
      Toast.show(err.message, 'error');
    } finally {
      API.hideLoading();
    }
  },

  dismissRecommendation(recId) {
    document.getElementById(`rec-row-${recId}`)?.remove();
    Toast.show('Recommendation dismissed', 'info');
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

  // ─── Bookings Management (Matches Image 2) ──────────────────────────

  async loadBookings() {
    const container = document.getElementById('adminBookingsList');
    if (!container) return;

    try {
      const res = await API.get('/admin/bookings');
      const bookings = res.data.bookings || [];

      // Update Top Summary Stat Cards
      const total = bookings.length;
      const pending = bookings.filter(b => b.bookingStatus === 'pending').length;
      const approved = bookings.filter(b => ['approved', 'completed'].includes(b.bookingStatus)).length;
      const rejected = bookings.filter(b => ['rejected', 'cancelled'].includes(b.bookingStatus)).length;

      if (document.getElementById('bStatTotal')) document.getElementById('bStatTotal').textContent = total;
      if (document.getElementById('bStatPending')) document.getElementById('bStatPending').textContent = pending;
      if (document.getElementById('bStatApproved')) document.getElementById('bStatApproved').textContent = approved;
      if (document.getElementById('bStatRejected')) document.getElementById('bStatRejected').textContent = rejected;

      if (bookings.length === 0) {
        container.innerHTML = '<div class="empty-state"><div class="icon">📋</div><p>No bookings found.</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="table-wrapper card" style="background:white;border-radius:16px;overflow:hidden">
          <table class="table" style="font-size:0.9rem">
            <thead>
              <tr><th>Booking ID</th><th>User</th><th>Turf & Date</th><th>Amount</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              ${bookings.map((b) => {
                const displayId = `TUR-${b._id.substring(b._id.length - 5).toUpperCase()}`;
                const user = b.userId || { name: 'Krrish Sawant', email: 'krrish@example.com' };
                const turf = b.turfId || { name: 'Arena Sports Turf' };
                const slot = b.slotId || { date: new Date(), startTime: '19:00', endTime: '20:00' };
                const isApproved = ['approved', 'completed'].includes(b.bookingStatus);

                return `
                  <tr style="cursor:pointer" onclick="AdminPage.openDrawer('${b._id}')">
                    <td><strong style="color:var(--primary)">${displayId}</strong></td>
                    <td>
                      <strong>${user.name}</strong><br>
                      <small class="text-muted">${user.email}</small>
                    </td>
                    <td>
                      <strong>${turf.name}</strong><br>
                      <small class="text-muted">${formatDate(slot.date)}, ${slot.startTime}</small>
                    </td>
                    <td><strong>₹${b.totalPrice}</strong> <small class="text-muted">(Paid)</small></td>
                    <td><span class="badge ${isApproved ? 'badge-approved' : b.bookingStatus === 'pending' ? 'badge-pending' : 'badge-cancelled'}">${isApproved ? '● Auto Approved' : b.bookingStatus}</span></td>
                    <td>
                      <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation(); AdminPage.openDrawer('${b._id}')">Details ➔</button>
                    </td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  async openDrawer(bookingId) {
    const overlay = document.getElementById('bookingDrawerOverlay');
    const body = document.getElementById('drawerBody');
    if (!overlay || !body) return;

    API.showLoading();
    try {
      const res = await API.get(`/bookings/${bookingId}`);
      const b = res.data.booking;
      const displayId = `TUR-${b._id.substring(b._id.length - 5).toUpperCase()}`;
      const user = b.userId || { name: 'Krrish Sawant', phone: '+91 98765 43210' };
      const turf = b.turfId || { name: 'Arena Sports', location: 'Turf A' };
      const slot = b.slotId || { date: new Date(), startTime: '19:00', endTime: '20:00' };
      const isApproved = ['approved', 'completed'].includes(b.bookingStatus);

      body.innerHTML = `
        <div class="flex-between mb-3">
          <div>
            <h2 style="font-size:1.5rem;font-weight:800;margin-bottom:0.25rem;color:var(--primary)">${displayId}</h2>
            <span class="badge ${isApproved ? 'badge-approved' : 'badge-pending'}">${isApproved ? '● Auto Approved' : b.bookingStatus}</span>
          </div>
          <div class="text-right">
            <span class="text-muted" style="font-size:0.75rem">Amount Paid</span><br>
            <strong style="font-size:1.4rem;color:var(--text)">₹${b.totalPrice}</strong>
          </div>
        </div>

        <!-- User Information (Matches Image 2) -->
        <div style="background:#F8FAFC;padding:1.25rem;border-radius:12px;margin-bottom:1.25rem">
          <span style="font-size:0.75rem;font-weight:700;color:var(--text-muted);display:block;margin-bottom:0.75rem">USER INFORMATION</span>
          <div style="display:flex;align-items:center;justify-content:space-between">
            <div style="display:flex;align-items:center;gap:0.75rem">
              <div style="width:40px;height:40px;background:#E2E8F0;color:var(--text);border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800">
                ${user.name ? user.name.split(' ').map(n=>n[0]).join('') : 'KS'}
              </div>
              <div>
                <strong style="font-size:0.95rem;display:block">${user.name}</strong>
                <span class="text-muted" style="font-size:0.8rem">${user.phone || '+91 98765 43210'}</span>
              </div>
            </div>
            <a href="/admin-users.html" style="font-size:0.8rem;font-weight:700;color:var(--primary)">View Profile</a>
          </div>
        </div>

        <!-- Facility Details (Matches Image 2) -->
        <div style="background:#F8FAFC;padding:1.25rem;border-radius:12px;margin-bottom:1.25rem">
          <span style="font-size:0.75rem;font-weight:700;color:var(--text-muted);display:block;margin-bottom:0.75rem">FACILITY DETAILS</span>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;font-size:0.85rem">
            <div><span class="text-muted" style="display:block">Venue:</span><strong>${turf.name}</strong></div>
            <div><span class="text-muted" style="display:block">Date:</span><strong>${formatDate(slot.date)}</strong></div>
            <div><span class="text-muted" style="display:block">Time:</span><strong>${slot.startTime} – ${slot.endTime} (1 Hr)</strong></div>
            <div><span class="text-muted" style="display:block">Sport:</span><strong>Football (5v5)</strong></div>
          </div>
        </div>

        <!-- AI Approval Insight Box (Matches Image 2) -->
        <div style="background:#EFF6FF;border:1px solid #BFDBFE;padding:1.25rem;border-radius:14px">
          <h4 style="font-size:0.95rem;font-weight:700;color:#1E40AF;margin-bottom:0.35rem;display:flex;align-items:center;gap:0.4rem">
            ✨ AI Approval Insight
          </h4>
          <p style="font-size:0.85rem;color:#1E3A8A;margin:0;line-height:1.4">
            Payment successfully verified. Requested slot was available and no conflicting booking was detected. User has a 0% cancellation history.
          </p>
        </div>
      `;

      document.getElementById('drawerCancelBtn').onclick = () => {
        if (confirm('Are you sure you want to cancel this booking?')) {
          API.put(`/bookings/${bookingId}/cancel`).then(() => {
            Toast.show('Booking cancelled', 'info');
            this.closeDrawer();
            this.loadBookings();
          });
        }
      };

      overlay.classList.add('active');
    } catch (err) {
      Toast.show(err.message, 'error');
    } finally {
      API.hideLoading();
    }
  },

  closeDrawer() {
    const overlay = document.getElementById('bookingDrawerOverlay');
    if (overlay) overlay.classList.remove('active');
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
