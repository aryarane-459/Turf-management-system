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
          <div class="turf-detail-header">
            <div class="container">
              <h1>${turf.name}</h1>
              <div class="detail-meta">
                <span class="detail-meta-item">📍 ${turf.location}</span>
                <span class="detail-meta-item">💰 ₹${turf.pricePerHour}/hour</span>
              </div>
            </div>
          </div>
          <div class="container page-wrapper">
                  <div class="turf-detail-img">
                  <img
    src="${
      turf.images && turf.images.length > 0
        ? turf.images[0]
        : 'https://via.placeholder.com/900x400?text=No+Image'
    }"
    alt="${turf.name}"
  >
                  </div>
            <p class="mb-3">${turf.description}</p>

            <div class="section">
              <h2 class="section-title">Select Date, Start Time & Duration</h2>
              <div class="form-group" style="max-width:300px">
                <label class="form-label" for="slotDate">Choose Date</label>
                <input type="date" id="slotDate" class="form-control" value="${date}" min="${new Date().toISOString().split('T')[0]}">
              </div>

              <p class="form-label mt-3">Choose Start Time</p>
              <div id="slotsContainer">
                ${this.renderSlots(allSlots)}
              </div>

              <div id="durationSection" class="hidden mt-3">
                <div class="form-group" style="max-width:300px">
                  <label class="form-label" for="hoursSelect">How many hours?</label>
                  <select id="hoursSelect" class="form-control"></select>
                </div>
              </div>

              <div id="selectedSlotInfo" class="mt-3 hidden">
                <div class="alert alert-info" id="slotInfoText"></div>
                <button class="btn btn-primary btn-lg" id="bookNowBtn">Book Now</button>
              </div>
            </div>
          </div>`;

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
    const infoText = document.getElementById('slotInfoText');

    durationSection.classList.remove('hidden');
    hoursSelect.innerHTML = Array.from({ length: maxHours }, (_, i) => {
      const h = i + 1;
      return `<option value="${h}"${h === this.selectedHours ? ' selected' : ''}>${h} hour${h > 1 ? 's' : ''}</option>`;
    }).join('');

    if (this.selectedHours > maxHours) {
      this.selectedHours = maxHours;
      hoursSelect.value = String(maxHours);
    }

    const endTime = this.addHoursToTime(this.selectedSlot.start, this.selectedHours);
    const totalPrice = turf.pricePerHour * this.selectedHours;

    infoEl.classList.remove('hidden');
    infoText.textContent = `Selected: ${this.selectedSlot.start} - ${endTime} (${this.selectedHours} hr${this.selectedHours > 1 ? 's' : ''}) | ₹${totalPrice} total`;

    hoursSelect.onchange = (e) => {
      this.selectedHours = parseInt(e.target.value, 10);
      this.updateBookingSummary(turf, allSlots);
    };
  },

  attachSlotListeners(turf, allSlots) {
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

        document.getElementById('bookNowBtn').onclick = () => {
          if (!Auth.isLoggedIn()) {
            Toast.show('Please login to book a slot', 'warning');
            setTimeout(() => { window.location.href = '/login.html'; }, 1500);
            return;
          }

          const dateInput = document.getElementById('slotDate');
          const endTime = this.addHoursToTime(this.selectedSlot.start, this.selectedHours);

          sessionStorage.setItem('selectedSlot', JSON.stringify({
            startTime: this.selectedSlot.start,
            endTime,
            hours: this.selectedHours,
            date: dateInput ? dateInput.value : new Date().toISOString().split('T')[0],
          }));

          window.location.href = `/booking.html?slotId=${this.selectedSlot.id}&turfId=${turf._id}&hours=${this.selectedHours}`;
        };
      });
    });
  },
};

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('turfsGrid') && !document.getElementById('turfContent')) {
    TurfsPage.init();
  }
});
