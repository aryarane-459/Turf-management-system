/**
 * Bookings module.
 * Handles booking creation, history, and cancellation.
 */

const BookingsPage = {
  pendingCancelId: null,

  addHoursToTime(startTime, hours) {
    const [h, m] = startTime.split(':').map(Number);
    const total = h * 60 + m + hours * 60;
    return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  },

  async initBookingPage() {
    if (!Auth.requireAuth()) return;
    Auth.updateNavbar();

    const params = new URLSearchParams(window.location.search);
    const slotId = params.get('slotId');
    const turfId = params.get('turfId');
    const hours = parseInt(params.get('hours') || '1', 10);

    if (!slotId || !turfId) {
      document.getElementById('bookingContent').innerHTML =
        '<div class="alert alert-error">Invalid booking parameters.</div>';
      return;
    }

    await this.renderBookingForm(slotId, turfId, hours);
  },

  async renderBookingForm(slotId, turfId, hours) {
    const container = document.getElementById('bookingContent');

    try {
      const res = await API.get(`/turfs/${turfId}`);
      const turf = res.data.turf;

      const storedSlot = sessionStorage.getItem('selectedSlot');
      const today = new Date().toISOString().split('T')[0];
      let slotInfo = { startTime: '—', endTime: '—', date: today, hours: hours || 1 };

      if (storedSlot) {
        slotInfo = { ...slotInfo, ...JSON.parse(storedSlot) };
      }

      let selectedHours = slotInfo.hours || hours || 1;
      const endTime = slotInfo.endTime || this.addHoursToTime(slotInfo.startTime, selectedHours);
      let totalPrice = turf.pricePerHour * selectedHours;

      const renderSummary = () => {
        const end = this.addHoursToTime(slotInfo.startTime, selectedHours);
        totalPrice = turf.pricePerHour * selectedHours;
        document.getElementById('bookingEndTime').textContent = end;
        document.getElementById('bookingHours').textContent = `${selectedHours} hour${selectedHours > 1 ? 's' : ''}`;
        document.getElementById('bookingTotal').textContent = `₹${totalPrice}`;
      };

      container.innerHTML = `
        <div class="card">
          <div class="card-body">
            <h3 class="card-title">${turf.name}</h3>
            <p class="card-text">📍 ${turf.location}</p>
            <hr style="border:none;border-top:1px solid var(--border);margin:1rem 0">
            <div class="detail-meta">
              <span>📅 ${slotInfo.date || today}</span>
              <span>🕐 ${slotInfo.startTime} - <span id="bookingEndTime">${endTime}</span></span>
              <span>⏱️ <span id="bookingHours">${selectedHours} hour${selectedHours > 1 ? 's' : ''}</span></span>
            </div>

            <div class="form-group mt-3" style="max-width:300px">
              <label class="form-label" for="hoursInput">Duration (hours)</label>
              <select id="hoursInput" class="form-control">
                ${Array.from({ length: 12 }, (_, i) => {
                  const h = i + 1;
                  return `<option value="${h}"${h === selectedHours ? ' selected' : ''}>${h} hour${h > 1 ? 's' : ''}</option>`;
                }).join('')}
              </select>
            </div>

            <div class="card-price mt-2">Total: <span id="bookingTotal">₹${totalPrice}</span></div>

            <div class="form-group mt-3">
              <label class="form-label" for="bookingNotes">Notes (optional)</label>
              <textarea id="bookingNotes" class="form-control" placeholder="Any special requests..."></textarea>
            </div>
          </div>
          <div class="card-footer">
            <a href="/turf-details.html?id=${turfId}" class="btn btn-ghost">Back</a>
            <button class="btn btn-primary" id="confirmBookingBtn">Confirm Booking</button>
          </div>
        </div>`;

      document.getElementById('hoursInput').addEventListener('change', (e) => {
        selectedHours = parseInt(e.target.value, 10);
        renderSummary();
      });

      document.getElementById('confirmBookingBtn').addEventListener('click', () => {
        const end = this.addHoursToTime(slotInfo.startTime, selectedHours);
        this.showConfirmModal(turf, { ...slotInfo, endTime: end, hours: selectedHours }, totalPrice, slotId, selectedHours);
      });
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  showConfirmModal(turf, slotInfo, totalPrice, slotId, hours) {
    const modal = document.getElementById('confirmModal');
    const body = document.getElementById('modalBody');

    body.innerHTML = `
      <p>Please confirm your booking details:</p>
      <ul style="margin:1rem 0;padding-left:1.5rem;line-height:2">
        <li><strong>Turf:</strong> ${turf.name}</li>
        <li><strong>Location:</strong> ${turf.location}</li>
        <li><strong>Date:</strong> ${slotInfo.date}</li>
        <li><strong>Time:</strong> ${slotInfo.startTime} - ${slotInfo.endTime}</li>
        <li><strong>Duration:</strong> ${hours} hour${hours > 1 ? 's' : ''}</li>
        <li><strong>Total:</strong> ₹${totalPrice}</li>
      </ul>
      <p class="text-muted" style="font-size:0.85rem">Your booking will be pending until admin approval.</p>`;

    Modal.open('confirmModal');

    document.getElementById('modalConfirm').onclick = async () => {
      const notes = document.getElementById('bookingNotes')?.value || '';
      API.showLoading();
      try {
        await API.post('/bookings', { slotId, hours, notes });
        Modal.close('confirmModal');
        Toast.show('Booking created successfully!', 'success');
        sessionStorage.removeItem('selectedSlot');
        setTimeout(() => { window.location.href = '/my-bookings.html'; }, 1500);
      } catch (err) {
        Toast.show(err.message, 'error');
      } finally {
        API.hideLoading();
      }
    };

    document.getElementById('modalCancel').onclick = () => Modal.close('confirmModal');
    document.getElementById('modalClose').onclick = () => Modal.close('confirmModal');
  },

  async initMyBookings() {
    if (!Auth.requireAuth()) return;
    Auth.updateNavbar();
    await this.loadMyBookings();
  },

  getBookingEndTime(booking) {
    if (booking.hours && booking.slotId?.startTime) {
      return this.addHoursToTime(booking.slotId.startTime, booking.hours);
    }
    return booking.slotId?.endTime || '—';
  },

  async loadMyBookings() {
    const container = document.getElementById('bookingsList');

    try {
      const res = await API.get('/bookings');
      const bookings = res.data.bookings;

      if (bookings.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <div class="icon">📋</div>
            <p>No bookings yet. <a href="/turfs.html">Browse turfs</a> to get started!</p>
          </div>`;
        return;
      }

      container.innerHTML = `
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr>
                <th>Turf</th>
                <th>Date</th>
                <th>Time</th>
                <th>Duration</th>
                <th>Price</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${bookings
                .map(
                  (b) => `
                <tr>
                  <td>
                    <strong>${b.turfId?.name || '—'}</strong><br>
                    <small class="text-muted">${b.turfId?.location || ''}</small>
                  </td>
                  <td>${b.slotId?.date ? formatDate(b.slotId.date) : '—'}</td>
                  <td>${b.slotId ? `${b.slotId.startTime} - ${this.getBookingEndTime(b)}` : '—'}</td>
                  <td>${b.hours || 1} hr${(b.hours || 1) > 1 ? 's' : ''}</td>
                  <td>₹${b.totalPrice}</td>
                  <td>${statusBadge(b.bookingStatus)}</td>
                  <td>
                    ${
                      ['pending', 'approved'].includes(b.bookingStatus)
                        ? `<button class="btn btn-danger btn-sm" onclick="BookingsPage.promptCancel('${b._id}')">Cancel</button>`
                        : '—'
                    }
                  </td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>`;
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  promptCancel(bookingId) {
    this.pendingCancelId = bookingId;
    Modal.open('cancelModal');

    document.getElementById('cancelModalYes').onclick = () => this.cancelBooking();
    document.getElementById('cancelModalNo').onclick = () => Modal.close('cancelModal');
    document.getElementById('cancelModalClose').onclick = () => Modal.close('cancelModal');
  },

  async cancelBooking() {
    if (!this.pendingCancelId) return;
    API.showLoading();

    try {
      await API.put(`/bookings/${this.pendingCancelId}/cancel`);
      Modal.close('cancelModal');
      Toast.show('Booking cancelled successfully', 'success');
      await this.loadMyBookings();
    } catch (err) {
      Toast.show(err.message, 'error');
    } finally {
      API.hideLoading();
      this.pendingCancelId = null;
    }
  },
};

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('bookingContent')) {
    BookingsPage.initBookingPage();
  }
  if (document.getElementById('bookingsList')) {
    BookingsPage.initMyBookings();
  }
});
