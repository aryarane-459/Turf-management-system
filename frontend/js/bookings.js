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
      const currentUser = Auth.getUser() || { name: 'Rahul Sharma', email: 'rahul.sharma@example.com', phone: '+91 98765 43210' };

      const storedSlot = sessionStorage.getItem('selectedSlot');
      const today = new Date().toISOString().split('T')[0];
      let slotInfo = { startTime: '19:00', endTime: '20:00', date: today, hours: hours || 1 };

      if (storedSlot) {
        slotInfo = { ...slotInfo, ...JSON.parse(storedSlot) };
      }

      let selectedHours = slotInfo.hours || hours || 1;
      const endTime = slotInfo.endTime || this.addHoursToTime(slotInfo.startTime, selectedHours);
      const baseFee = turf.pricePerHour * selectedHours;
      const platformFee = 30;
      const taxAmount = Math.round(baseFee * 0.18);
      const totalAmount = baseFee + platformFee + taxAmount;

      container.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 380px;gap:2rem" class="booking-review-grid">
          <!-- Left Column -->
          <div>
            <!-- Booking Details Card -->
            <div class="card mb-3" style="padding:1.5rem;border-radius:16px;background:white">
              <div class="flex-between mb-2">
                <h3 style="font-size:1.2rem;font-weight:700;margin:0">Booking Details</h3>
                <a href="/turf-details.html?id=${turfId}" style="font-size:0.85rem;font-weight:600;color:var(--primary)">Edit Booking</a>
              </div>
              <div style="display:flex;gap:1.25rem;align-items:center">
                <img src="${turf.images && turf.images.length ? turf.images[0] : 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=400&q=80'}" alt="${turf.name}" style="width:110px;height:75px;object-fit:cover;border-radius:12px">
                <div>
                  <h4 style="font-size:1.1rem;font-weight:700;margin-bottom:0.25rem">${turf.name}</h4>
                  <p class="text-muted" style="font-size:0.85rem;margin-bottom:0.5rem">📍 ${turf.location}</p>
                  <div class="flex gap-2" style="font-size:0.85rem;font-weight:600;color:var(--text)">
                    <span>📅 ${slotInfo.date || today}</span>
                    <span>🕒 ${slotInfo.startTime} – ${endTime}</span>
                    <span>⚽ Football, 8 Players</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Contact Details Card -->
            <div class="card mb-3" style="padding:1.5rem;border-radius:16px;background:white">
              <div class="flex-between mb-2">
                <h3 style="font-size:1.2rem;font-weight:700;margin:0">Contact Details</h3>
                <a href="/account.html" style="font-size:0.85rem;font-weight:600;color:var(--primary)">Edit</a>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;font-size:0.9rem">
                <div>
                  <span class="text-muted" style="font-size:0.8rem;display:block">Name</span>
                  <strong style="font-weight:700;color:var(--text)">${currentUser.name || 'User'}</strong>
                </div>
                <div>
                  <span class="text-muted" style="font-size:0.8rem;display:block">Email</span>
                  <strong style="font-weight:700;color:var(--text)">${currentUser.email || ''}</strong>
                </div>
                <div>
                  <span class="text-muted" style="font-size:0.8rem;display:block">Mobile</span>
                  <strong style="font-weight:700;color:var(--text)">${currentUser.phone || '+91 98765 43210'}</strong>
                </div>
              </div>
            </div>

            <!-- Payment Method Card -->
            <div class="card mb-3" style="padding:1.5rem;border-radius:16px;background:white">
              <h3 style="font-size:1.2rem;font-weight:700;margin-bottom:1rem">Payment Method</h3>
              <div style="display:grid;grid-template-columns:140px 1fr;gap:1.5rem;border:1px solid var(--border);border-radius:12px;overflow:hidden">
                <div style="background:#F8FAFC;border-right:1px solid var(--border);padding:0.5rem">
                  <button type="button" class="pay-tab-btn active" id="payTabCard" onclick="switchPayTab('Card')" style="width:100%;text-align:left;padding:0.75rem 1rem;border:none;background:white;font-weight:700;color:var(--primary);border-radius:8px;margin-bottom:4px;cursor:pointer">💳 Card</button>
                  <button type="button" class="pay-tab-btn" id="payTabUPI" onclick="switchPayTab('UPI')" style="width:100%;text-align:left;padding:0.75rem 1rem;border:none;background:transparent;font-weight:600;color:var(--text-muted);border-radius:8px;margin-bottom:4px;cursor:pointer">📱 UPI</button>
                  <button type="button" class="pay-tab-btn" id="payTabNet" onclick="switchPayTab('Net Banking')" style="width:100%;text-align:left;padding:0.75rem 1rem;border:none;background:transparent;font-weight:600;color:var(--text-muted);border-radius:8px;margin-bottom:4px;cursor:pointer">🏛️ Net Banking</button>
                  <button type="button" class="pay-tab-btn" id="payTabWallet" onclick="switchPayTab('Wallet')" style="width:100%;text-align:left;padding:0.75rem 1rem;border:none;background:transparent;font-weight:600;color:var(--text-muted);border-radius:8px;cursor:pointer">👛 Wallet</button>
                </div>
                <div style="padding:1.25rem" id="payFormArea">
                  <div class="form-group mb-2">
                    <label class="form-label" style="font-size:0.8rem;font-weight:600">Card Number</label>
                    <input type="text" class="form-control" placeholder="0000 0000 0000 0000" value="4532 8910 1112 1314" style="background:#F8FAFC">
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem" class="mb-2">
                    <div>
                      <label class="form-label" style="font-size:0.8rem;font-weight:600">Expiry Date</label>
                      <input type="text" class="form-control" placeholder="MM/YY" value="08/28" style="background:#F8FAFC">
                    </div>
                    <div>
                      <label class="form-label" style="font-size:0.8rem;font-weight:600">CVV</label>
                      <input type="password" class="form-control" placeholder="•••" value="123" style="background:#F8FAFC">
                    </div>
                  </div>
                  <div class="form-group mb-2">
                    <label class="form-label" style="font-size:0.8rem;font-weight:600">Name on Card</label>
                    <input type="text" class="form-control" placeholder="Rahul Sharma" value="${currentUser.name || 'Rahul Sharma'}" style="background:#F8FAFC">
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Right Column -->
          <div>
            <!-- Price Summary Card -->
            <div class="card mb-3" style="padding:1.5rem;border-radius:16px;background:white">
              <h3 style="font-size:1.2rem;font-weight:700;margin-bottom:1rem">Price Summary</h3>
              <div style="display:flex;justify-content:space-between;margin-bottom:0.6rem;font-size:0.9rem">
                <span class="text-muted">Turf fee (${selectedHours} hour)</span>
                <strong>₹${baseFee}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;margin-bottom:0.6rem;font-size:0.9rem">
                <span class="text-muted">Platform fee</span>
                <strong>₹${platformFee}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;margin-bottom:1rem;font-size:0.9rem">
                <span class="text-muted">Taxes & GST (18%)</span>
                <strong>₹${taxAmount}</strong>
              </div>
              <div style="border-top:1px solid var(--border);padding-top:1rem;display:flex;justify-content:space-between;align-items:center" class="mb-3">
                <span style="font-size:1.1rem;font-weight:700">Total Amount</span>
                <span style="font-size:1.5rem;font-weight:800;color:var(--primary)">₹${totalAmount}</span>
              </div>

              <!-- Instant Auto Approval Callout -->
              <div class="auto-approval-card">
                <div class="auto-approval-header">
                  ⚡ Instant Auto-Approval
                </div>
                <p style="font-size:0.78rem;color:#046A38;margin-top:0.35rem;line-height:1.35">
                  Your booking is automatically approved after successful payment, provided the selected slot remains available.
                </p>
                <div class="auto-approval-steps">
                  <div class="auto-step"><div class="auto-step-icon">💳</div>Pay</div>
                  <div style="color:#10B981;font-weight:900">➔</div>
                  <div class="auto-step"><div class="auto-step-icon">📋</div>Check</div>
                  <div style="color:#10B981;font-weight:900">➔</div>
                  <div class="auto-step"><div class="auto-step-icon">✓</div>APPROVED</div>
                </div>
                <div style="font-size:0.75rem;color:#046A38;line-height:1.6">
                  <div>✓ Payment verified instantly</div>
                  <div>✓ Real-time slot availability check</div>
                  <div>✓ No booking conflict guaranteed</div>
                </div>
              </div>

              <!-- Cancellation Policy Box -->
              <div style="background:#F8FAFC;padding:0.75rem 1rem;border-radius:10px;font-size:0.8rem;color:var(--text-muted);margin-bottom:1rem">
                <strong>ℹ️ Cancellation Policy</strong><br>
                Free cancellation up to 2 hours before the booking time.
              </div>

              <label style="display:flex;align-items:center;gap:0.5rem;font-size:0.8rem;margin-bottom:1.25rem;cursor:pointer">
                <input type="checkbox" id="agreeTermsCheck" checked> I agree to the <a href="#" style="color:var(--primary)">booking terms</a> and <a href="#" style="color:var(--primary)">cancellation policy</a>.
              </label>

              <button class="btn btn-primary w-full" id="payAndConfirmBtn" style="padding:0.85rem;font-weight:700;font-size:1.05rem;border-radius:10px">
                Pay ₹${totalAmount} & Confirm Booking ➔
              </button>
              <p class="text-center text-muted mt-2" style="font-size:0.75rem">🔒 Secure encrypted checkout</p>
            </div>
          </div>
        </div>`;

      // Event listener for payment submission
      let selectedPayMethod = 'Card';

      window.switchPayTab = (method) => {
        selectedPayMethod = method;
        document.querySelectorAll('.pay-tab-btn').forEach(btn => {
          btn.style.background = 'transparent';
          btn.style.color = 'var(--text-muted)';
        });
        const activeBtn = document.getElementById(`payTab${method === 'Card' ? 'Card' : method === 'UPI' ? 'UPI' : method === 'Net Banking' ? 'Net' : 'Wallet'}`);
        if (activeBtn) {
          activeBtn.style.background = 'white';
          activeBtn.style.color = 'var(--primary)';
        }
      };

      document.getElementById('payAndConfirmBtn').onclick = async () => {
        const agree = document.getElementById('agreeTermsCheck').checked;
        if (!agree) {
          Toast.show('Please accept the booking terms to proceed', 'warning');
          return;
        }

        API.showLoading();
        try {
          const res = await API.post('/bookings', {
            slotId,
            hours: selectedHours,
            paymentMethod: selectedPayMethod,
            paymentStatus: 'paid',
            players: 10,
          });

          const booking = res.data.booking;
          Toast.show('🎉 Booking Confirmed and Automatically Approved!', 'success');
          sessionStorage.removeItem('selectedSlot');

          setTimeout(() => {
            window.location.href = `/booking/${booking._id}`;
          }, 1000);
        } catch (err) {
          Toast.show(err.message, 'error');
        } finally {
          API.hideLoading();
        }
      };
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

  activeTab: 'upcoming',

  filterTab(tab) {
    this.activeTab = tab;
    ['tabUpcoming', 'tabCompleted', 'tabCancelled'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('active');
    });
    const activeEl = document.getElementById(`tab${tab.charAt(0).toUpperCase() + tab.slice(1)}`);
    if (activeEl) activeEl.classList.add('active');

    this.loadMyBookings();
  },

  async loadMyBookings() {
    const container = document.getElementById('bookingsList');

    try {
      const res = await API.get('/bookings');
      let bookings = res.data.bookings || [];

      if (this.activeTab === 'upcoming') {
        bookings = bookings.filter(b => ['approved', 'pending'].includes(b.bookingStatus));
      } else if (this.activeTab === 'completed') {
        bookings = bookings.filter(b => b.bookingStatus === 'completed');
      } else if (this.activeTab === 'cancelled') {
        bookings = bookings.filter(b => ['cancelled', 'rejected'].includes(b.bookingStatus));
      }

      if (bookings.length === 0) {
        container.innerHTML = `
          <div class="empty-state card" style="padding:3rem;background:white;border-radius:16px">
            <div class="icon" style="font-size:3rem">📋</div>
            <p style="font-size:1.1rem;font-weight:600;margin-top:0.5rem">No ${this.activeTab} bookings found.</p>
            <a href="/turfs.html" class="btn btn-primary btn-sm mt-2" style="border-radius:20px">Browse Turfs to Play</a>
          </div>`;
        return;
      }

      container.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(360px, 1fr));gap:1.5rem">
          ${bookings.map(b => {
            const turf = b.turfId || { name: 'Kickoff Arena', location: 'Mumbai' };
            const slot = b.slotId || { date: new Date(), startTime: '18:00', endTime: '19:00' };
            const displayId = `TUR-${b._id.substring(b._id.length - 5).toUpperCase()}`;
            const isApproved = ['approved', 'completed'].includes(b.bookingStatus);

            return `
              <div class="card" style="border-radius:16px;overflow:hidden;background:white;border:1px solid var(--border)">
                <div style="display:flex;gap:0">
                  <div style="width:130px;height:140px;flex-shrink:0;position:relative">
                    <img src="${turf.images && turf.images.length ? turf.images[0] : 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=400&q=80'}" style="width:100%;height:100%;object-fit:cover">
                  </div>
                  <div style="padding:1rem;flex:1;display:flex;flex-direction:column;justify-content:space-between">
                    <div>
                      <div class="flex-between mb-1" style="align-items:flex-start">
                        <div>
                          <h4 style="font-size:1.05rem;font-weight:700;margin:0">${turf.name}</h4>
                          <span style="font-size:0.75rem;color:var(--text-muted);font-weight:600"># ${displayId}</span>
                        </div>
                        <span class="badge ${isApproved ? 'badge-approved' : b.bookingStatus === 'pending' ? 'badge-pending' : 'badge-cancelled'}" style="font-size:0.7rem;font-weight:700">
                          ${isApproved ? 'Confirmed' : b.bookingStatus}
                        </span>
                      </div>
                      <div style="font-size:0.8rem;color:var(--text-muted);margin-top:0.35rem">
                        <span>📅 ${b.slotId?.date ? formatDate(b.slotId.date) : 'Upcoming'}</span><br>
                        <span>🕒 ${slot.startTime} – ${this.getBookingEndTime(b)}</span><br>
                        <strong style="color:var(--primary);font-size:0.9rem">₹${b.totalPrice}</strong>
                      </div>
                    </div>

                    <div style="display:flex;gap:0.35rem;margin-top:0.75rem" class="flex-wrap">
                      <a href="/booking/${b._id}" class="btn btn-ghost btn-sm" style="font-size:0.75rem;padding:0.3rem 0.6rem;border:1px solid var(--border)">View Details</a>
                      <button class="btn btn-ghost btn-sm" onclick="window.open('https://maps.google.com/?q=' + encodeURIComponent('${turf.name}'), '_blank')" style="font-size:0.75rem;padding:0.3rem 0.6rem;border:1px solid var(--border)">🧭 Directions</button>
                      ${['pending', 'approved'].includes(b.bookingStatus) ? `
                        <button class="btn btn-danger btn-sm" onclick="BookingsPage.promptCancel('${b._id}')" style="font-size:0.75rem;padding:0.3rem 0.6rem;border-radius:6px">✕</button>
                      ` : ''}
                    </div>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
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
