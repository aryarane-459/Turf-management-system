/**
 * Turf controller.
 * Handles public turf listing and detail views.
 */

const Turf = require('../models/Turf');
const Slot = require('../models/Slot');
const { sendSuccess, sendError, isValidObjectId, normalizeDate } = require('../utils/helpers');

/**
 * GET /api/turfs
 * List all active turfs.
 */
const getAllTurfs = async (req, res) => {
  try {
    const turfs = await Turf.find({ isActive: true }).sort({ createdAt: -1 });
    sendSuccess(res, 200, 'Turfs retrieved', { turfs });
  } catch (error) {
    sendError(res, 500, error.message);
  }
};

/**
 * Automatically ensure default hourly time slots (06:00 - 23:00) exist
 * for a given turf and date. Safe & idempotent thanks to the unique index.
 */
const ensureSlotsForDate = async (turfId, date) => {
  const existingCount = await Slot.countDocuments({ turfId, date });
  if (existingCount > 0) return;

  const docs = [];
  for (let hour = 6; hour < 23; hour++) {
    const startTime = `${String(hour).padStart(2, '0')}:00`;
    const endTime = `${String(hour + 1).padStart(2, '0')}:00`;
    docs.push({ turfId, date, startTime, endTime, isBooked: false });
  }

  try {
    await Slot.insertMany(docs, { ordered: false });
  } catch (err) {
    // Ignore duplicate key errors (code 11000) from concurrent requests
    if (err.code !== 11000 && !(err.writeErrors && err.writeErrors.every((e) => e.code === 11000))) {
      throw err;
    }
  }
};

/**
 * GET /api/turfs/:id
 * Get single turf with optional available slots for a date.
 */
const getTurfById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return sendError(res, 400, 'Invalid turf ID');
    }

    const turf = await Turf.findById(id);
    if (!turf || !turf.isActive) {
      return sendError(res, 404, 'Turf not found');
    }

    // Auto-create default slots if missing, then fetch available ones
    let slots = [];
    if (req.query.date) {
      try {
        const date = normalizeDate(req.query.date);
        await ensureSlotsForDate(id, date);
        slots = await Slot.find({
          turfId: id,
          date,
          isBooked: false,
        }).sort({ startTime: 1 });
      } catch {
        return sendError(res, 400, 'Invalid date format. Use YYYY-MM-DD');
      }
    }

    sendSuccess(res, 200, 'Turf retrieved', { turf, slots });
  } catch (error) {
    sendError(res, 500, error.message);
  }
};

module.exports = { getAllTurfs, getTurfById };
