/**
 * Turfs page module.
 * Handles turf listing, search, and detail views with slot selection.
 */

const TurfsPage = {
  allTurfs: [],
  selectedSlot: null,
  selectedHours: 1,

  slotDurationHours(slot) {
    const [sh, sm] = slot.startTime.split(':').map(Number);
    const [eh, em] = slot.endTime.split(':').map(Number);
    return (eh * 60 + em - (sh * 60 + sm)) / 60;
  },

  addHoursToTime(startTime, hours) {
    const [h, m] = startTime.split(':').map(Number);
    const total = h * 60 + m + hours * 60;
    return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  },

  filterStartSlots(slots) {
    return (slots || []).filter((s) => !s.isBooked && this.slotDurationHours(s) === 1);
  },

  getMaxConsecutiveHours(slots, startSlotId) {
    const sorted = [...(slots || [])].sort((a, b) => a.startTime.localeCompare(b.startTime));
    const startIdx = sorted.findIndex((s) => s._id === startSlotId);
    if (startIdx === -1) return 1;

    let count = 0;
    for (let i = startIdx; i < sorted.length; i++) {
      const slot = sorted[i];
      if (slot.isBooked) break;
      if (this.slotDurationHours(slot) !== 1) break;
      if (i > startIdx && sorted[i - 1].endTime !== slot.startTime) break;
      count++;
    }
    return Math.max(count, 1);
  },

  async init() {
    Auth.updateNavbar();
    await this.loadTurfs();

    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.filterTurfs(e.target.value);
      });
    }
  },

  async loadTurfs() {
    const grid = document.getElementById('turfsGrid');
    try {
      const res = await API.get('/turfs');
      this.allTurfs = res.data.turfs;
      this.renderTurfs(this.allTurfs);
    } catch (err) {
      grid.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  },

  filterTurfs(query) {
    const q = query.toLowerCase();
    const filtered = this.allTurfs.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q)
    );
    this.renderTurfs(filtered);
  },

  renderTurfs(turfs) {
    const grid = document.getElementById('turfsGrid');
    if (!grid) return;

    if (turfs.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div class="icon">🏟️</div>
          <p>No turfs found. Try a different search.</p>
        </div>`;
      return;
    }

    grid.innerHTML = turfs
      .map(
        (turf) => `
      <div class="card">
        <div class="card-img"> <img
    src="${turf.images && turf.images.length ? turf.images[0] : 'https://via.placeholder.com/400x250?text=No+Image'}"
    alt="${turf.name}"
    class="turf-image"
  ></div>
        <div class="card-body">
          <h3 class="card-title">${turf.name}</h3>
          <p class="card-text">📍 ${turf.location}</p>
          <p class="card-text">${turf.description.substring(0, 100)}${turf.description.length > 100 ? '...' : ''}</p>
          <div class="card-price">₹${turf.pricePerHour}/hr</div>
        </div>
        <div class="card-footer">
          <a href="/turf-details.html?id=${turf._id}" class="btn btn-primary btn-sm">View & Book</a>
        </div>
      </div>`
      )
      .join('');
  },

  async loadTurfDetail(turfId) {
    const container = document.getElementById('turfContent');
    let selectedDate = new Date().toISOString().split('T')[0];
    let allSlots = [];

    const render = async (date) => {
      try {
        const res = await API.get(`/turfs/${turfId}?date=${date}`);
        const { turf, slots } = res.data;
        allSlots = slots || [];

        container.innerHTML = `
          <!-- Top Photo Gallery Grid (Matches Image 4) -->
          <div class="container mt-3">
            <div class="turf-gallery-grid">
              <div class="turf-gallery-main">
                <button type="button" style="position:absolute;top:16px;right:16px;width:40px;height:40px;border-radius:50%;background:white;border:none;box-shadow:0 4px 10px rgba(0,0,0,0.15);font-size:1.2rem;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:2" onclick="Toast.show('Saved to Favorites!', 'success')">♡</button>
                <img src="${turf.images && turf.images.length ? turf.images[0] : 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=900&q=80'}" alt="${turf.name}">
              </div>
              <div class="turf-gallery-side">
                <img src="${turf.images && turf.images.length > 1 ? turf.images[1] : 'https://images.unsplash.com/photo-1517747614396-d21a78b850e8?auto=format&fit=crop&w=600&q=80'}" alt="Facility Room">
              </div>
            </div>
          </div>

          <div class="container page-wrapper" style="padding-top:0">
            <div style="display:grid;grid-template-columns:1fr 380px;gap:2.5rem" class="turf-detail-layout">
              <!-- Left Details -->
              <div>
                <h1 style="font-size:2.25rem;font-weight:800;margin-bottom:0.35rem">${turf.name}</h1>
                <div class="flex gap-2 mb-3" style="align-items:center;font-size:0.9rem">
                  <span style="background:#FEF3C7;color:#D97706;padding:0.2rem 0.6rem;border-radius:6px;font-weight:700">★ 4.8 (324 reviews)</span>
                  <span class="text-muted">📍 ${turf.location} • 1.2 km away</span>
                </div>

                <div class="flex gap-1 mb-3">
                  <span class="badge badge-approved" style="font-size:0.8rem">⚽ Football</span>
                  <span class="badge badge-approved" style="font-size:0.8rem">🏏 Cricket</span>
                </div>

                <p class="mb-4" style="font-size:1rem;line-height:1.6;color:var(--text)">
                  ${turf.description}
                </p>

                <!-- Facilities Grid (Matches Image 4) -->
                <div class="mb-4">
                  <h3 style="font-size:1.2rem;font-weight:700;margin-bottom:1rem">Facilities</h3>
                  <div class="facilities-grid">
                    <div class="facility-box"><div class="facility-icon">💡</div><div class="facility-name">Floodlights</div></div>
                    <div class="facility-box"><div class="facility-icon">🅿️</div><div class="facility-name">Parking</div></div>
                    <div class="facility-box"><div class="facility-icon">👕</div><div class="facility-name">Changing Room</div></div>
                    <div class="facility-box"><div class="facility-icon">🚻</div><div class="facility-name">Washrooms</div></div>
                    <div class="facility-box"><div class="facility-icon">💧</div><div class="facility-name">Drinking Water</div></div>
                    <div class="facility-box"><div class="facility-icon">🎾</div><div class="facility-name">Equipment</div></div>
                    <div class="facility-box"><div class="facility-icon">📹</div><div class="facility-name">CCTV</div></div>
                    <div class="facility-box"><div class="facility-icon">🛋️</div><div class="facility-name">Seating</div></div>
                  </div>
                </div>

                <!-- AI Review Summary Box (Matches Image 4) -->
                <div class="ai-summary-banner" style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:14px;padding:1.25rem">
                  <div class="ai-summary-icon" style="background:#3B82F6">✨</div>
                  <div>
                    <h4 style="font-size:1rem;font-weight:700;color:#1E40AF;margin-bottom:0.25rem">✨ AI Review Summary</h4>
                    <p style="font-size:0.9rem;color:#1E3A8A;margin:0;line-height:1.4">
                      Customers highly appreciate the turf quality and lighting. Parking availability receives the most negative feedback during peak hours.
                    </p>
                  </div>
                </div>
              </div>

              <!-- Right Sticky Booking Card (Matches Image 4) -->
              <div>
                <div class="card" style="padding:1.5rem;border-radius:16px;background:white;position:sticky;top:90px;box-shadow:var(--shadow-lg)">
                  <div class="flex-between mb-2">
                    <div>
                      <span style="font-size:1.75rem;font-weight:800;color:var(--primary)">₹${turf.pricePerHour}</span>
                      <span style="font-size:0.85rem;color:var(--text-muted)">/hour</span>
                    </div>
                    <span style="font-size:0.75rem;color:var(--text-muted)">Base Price<br>Off-Peak: ₹600 ℹ️</span>
                  </div>

                  <div style="background:#ECFDF5;border:1px solid #A7F3D0;color:#046A38;padding:0.6rem 0.85rem;border-radius:10px;font-size:0.8rem;font-weight:600;margin-bottom:1.25rem">
                    ⚡ Weekend evening slots have high demand. Book early.
                  </div>

                  <!-- Date Picker Pills -->
                  <div class="form-group mb-3">
                    <label class="form-label" style="font-weight:700;font-size:0.85rem">Select Date</label>
                    <input type="date" id="slotDate" class="form-control" value="${date}" min="${new Date().toISOString().split('T')[0]}" style="border-radius:10px">
                  </div>

                  <!-- AI Recommendation Box -->
                  <div style="background:#EFF6FF;border:1px solid #BFDBFE;padding:0.85rem;border-radius:12px;margin-bottom:1.25rem">
                    <div style="font-size:0.8rem;font-weight:700;color:#1E40AF;margin-bottom:0.25rem;display:flex;align-items:center;gap:0.35rem">
                      ✨ AI Recommendation
                    </div>
                    <p style="font-size:0.78rem;color:#1E3A8A;margin-bottom:0.5rem">Based on previous bookings, 7 PM is preferred. Slot is available.</p>
                    <button type="button" class="btn btn-primary btn-sm" id="use7pmBtn" style="font-size:0.75rem;padding:0.25rem 0.75rem;border-radius:14px">Use 7:00 PM</button>
                  </div>

                  <!-- Time Slot Picker -->
                  <div class="form-group mb-3">
                    <label class="form-label" style="font-weight:700;font-size:0.85rem">Select Time</label>
                    <div id="slotsContainer">
                      ${this.renderSlots(allSlots)}
                    </div>
                  </div>

                  <!-- Duration & Players -->
                  <div class="form-group mb-3">
                    <label class="form-label" style="font-weight:700;font-size:0.85rem">Players</label>
                    <div style="display:flex;align-items:center;gap:1rem;background:#F8FAFC;padding:0.5rem 1rem;border-radius:10px;justify-content:space-between">
                      <span style="font-weight:700">Players</span>
                      <div style="display:flex;align-items:center;gap:0.75rem">
                        <button type="button" onclick="let p=document.getElementById('playerCount');p.textContent=Math.max(2,parseInt(p.textContent)-1)" style="width:28px;height:28px;border-radius:50%;border:1px solid #CBD5E1;background:white;font-weight:700;cursor:pointer">-</button>
                        <span id="playerCount" style="font-weight:800">8</span>
                        <button type="button" onclick="let p=document.getElementById('playerCount');p.textContent=Math.min(16,parseInt(p.textContent)+1)" style="width:28px;height:28px;border-radius:50%;border:1px solid #CBD5E1;background:white;font-weight:700;cursor:pointer">+</button>
                      </div>
                    </div>
                    <span class="text-muted" style="font-size:0.75rem;display:block;margin-top:0.25rem">Max 12 players</span>
                  </div>

                  <div id="durationSection" class="hidden mb-3">
                    <label class="form-label" style="font-weight:700;font-size:0.85rem">Duration (Hours)</label>
                    <select id="hoursSelect" class="form-control" style="border-radius:10px"></select>
                  </div>

                  <div id="selectedSlotInfo" class="mb-3 hidden">
                    <div class="flex-between mb-2">
                      <span class="text-muted" style="font-size:0.9rem">Total (1 hr)</span>
                      <strong style="font-size:1.4rem;color:var(--primary)" id="slotTotalText">₹${turf.pricePerHour}</strong>
                    </div>
                    <button class="btn btn-primary w-full" id="bookNowBtn" style="padding:0.85rem;font-weight:700;font-size:1.05rem;border-radius:10px">Proceed to Book ➔</button>
                  </div>
                </div>
              </div>
            </div>
          </div>`;

        if (window.TurfAI) {
          window.TurfAI.loadReviewSummary(turfId);
        }

        document.getElementById('slotDate').addEventListener('change', async (e) => {
          selectedDate = e.target.value;
          this.selectedSlot = null;
          this.selectedHours = 1;
          const slotsRes = await API.get(`/turfs/${turfId}?date=${selectedDate}`);
          allSlots = slotsRes.data.slots || [];
          document.getElementById('slotsContainer').innerHTML = this.renderSlots(allSlots);
          document.getElementById('durationSection').classList.add('hidden');
          document.getElementById('selectedSlotInfo').classList.add('hidden');
          this.attachSlotListeners(turf, allSlots);
        });

        this.attachSlotListeners(turf, allSlots);
      } catch (err) {
        container.innerHTML = `<div class="container page-wrapper"><div class="alert alert-error">${err.message}</div></div>`;
      }
    };

    await render(selectedDate);
  },

  renderSlots(slots) {
    const startSlots = this.filterStartSlots(slots);

    if (startSlots.length === 0) {
      return `<div class="empty-state"><div class="icon">📅</div><p>No available start times for this date. Try another date.</p></div>`;
    }

    return `<div class="slots-grid">${startSlots
      .map(
        (slot) => `
        <div class="slot-card" data-slot-id="${slot._id}" data-start="${slot.startTime}">
          <div class="slot-time">${slot.startTime}</div>
          <div class="slot-status">Available</div>
        </div>`
      )
      .join('')}</div>`;
  },

  updateBookingSummary(turf, allSlots) {
    if (!this.selectedSlot) return;

    const maxHours = this.getMaxConsecutiveHours(allSlots, this.selectedSlot.id);
    const hoursSelect = document.getElementById('hoursSelect');
    const durationSection = document.getElementById('durationSection');
    const infoEl = document.getElementById('selectedSlotInfo');
    const totalEl = document.getElementById('slotTotalText');

    if (durationSection && maxHours > 1) {
      durationSection.classList.remove('hidden');
      hoursSelect.innerHTML = Array.from({ length: maxHours }, (_, i) => {
        const h = i + 1;
        return `<option value="${h}"${h === this.selectedHours ? ' selected' : ''}>${h} hour${h > 1 ? 's' : ''}</option>`;
      }).join('');

      hoursSelect.onchange = (e) => {
        this.selectedHours = parseInt(e.target.value, 10);
        this.updateBookingSummary(turf, allSlots);
      };
    }

    if (this.selectedHours > maxHours) {
      this.selectedHours = maxHours;
    }

    const endTime = this.addHoursToTime(this.selectedSlot.start, this.selectedHours);
    const totalPrice = turf.pricePerHour * this.selectedHours;

    if (totalEl) totalEl.textContent = `₹${totalPrice}`;
    if (infoEl) infoEl.classList.remove('hidden');

    const bookNowBtn = document.getElementById('bookNowBtn');
    if (bookNowBtn) {
      bookNowBtn.onclick = () => {
        if (!Auth.isLoggedIn()) {
          Toast.show('Please login to book a slot', 'warning');
          setTimeout(() => { window.location.href = '/login.html'; }, 1200);
          return;
        }

        const dateInput = document.getElementById('slotDate');
        sessionStorage.setItem('selectedSlot', JSON.stringify({
          startTime: this.selectedSlot.start,
          endTime,
          hours: this.selectedHours,
          date: dateInput ? dateInput.value : new Date().toISOString().split('T')[0],
        }));

        window.location.href = `/booking.html?slotId=${this.selectedSlot.id}&turfId=${turf._id}&hours=${this.selectedHours}`;
      };
    }
  },

  attachSlotListeners(turf, allSlots) {
    // 7 PM AI recommendation button handler
    const use7pmBtn = document.getElementById('use7pmBtn');
    if (use7pmBtn) {
      use7pmBtn.onclick = () => {
        const slot7pm = document.querySelector('.slot-card[data-start="19:00"]') || document.querySelector('.slot-card');
        if (slot7pm) {
          slot7pm.click();
          Toast.show('✨ Selected 7:00 PM AI recommended slot', 'success');
        } else {
          Toast.show('7:00 PM slot is currently unavailable', 'warning');
        }
      };
    }

    document.querySelectorAll('.slot-card').forEach((card) => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.slot-card.selected').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');

        this.selectedSlot = {
          id: card.dataset.slotId,
          start: card.dataset.start,
        };
        this.selectedHours = 1;

        this.updateBookingSummary(turf, allSlots);
      });
    });
  },
};

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('turfsGrid') && !document.getElementById('turfContent')) {
    TurfsPage.init();
  }
});
