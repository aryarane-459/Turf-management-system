/**
 * Booking controller.
 * Handles user booking creation, history, and cancellation.
 */

const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Slot = require('../models/Slot');
const Turf = require('../models/Turf');
const { sendSuccess, sendError, isValidObjectId, timeToMinutes } = require('../utils/helpers');

/**
 * Find consecutive available hourly slots starting from a given slot.
 * @param {import('mongoose').Types.ObjectId} turfId
 * @param {Date} date
 * @param {import('mongoose').Document} startSlot
 * @param {number} hours
 * @param {import('mongoose').ClientSession} session
 * @returns {Promise<import('mongoose').Document[]>}
 */
const getConsecutiveSlots = async (turfId, date, startSlot, hours, session) => {
  const daySlots = await Slot.find({ turfId, date })
    .sort({ startTime: 1 })
    .session(session);

  const startIdx = daySlots.findIndex((s) => s._id.equals(startSlot._id));
  if (startIdx === -1) {
    throw new Error('Start slot not found for this date');
  }

  const selected = [];

  for (let i = 0; i < hours; i++) {
    const slot = daySlots[startIdx + i];
    if (!slot) {
      throw new Error(`Only ${selected.length} consecutive hour(s) available from this start time`);
    }
    if (slot.isBooked) {
      throw new Error('One or more selected hours are already booked');
    }
    if (i > 0 && daySlots[startIdx + i - 1].endTime !== slot.startTime) {
      throw new Error(`Only ${selected.length} consecutive hour(s) available from this start time`);
    }
    const slotDuration = (timeToMinutes(slot.endTime) - timeToMinutes(slot.startTime)) / 60;
    if (slotDuration !== 1) {
      throw new Error('Multi-hour booking requires 1-hour time slots. Please contact admin.');
    }
    selected.push(slot);
  }

  return selected;
};

/**
 * POST /api/bookings
 * Create a new booking for one or more consecutive hourly slots.
 * Uses a MongoDB transaction to prevent double booking.
 */
const createBooking = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { slotId, hours = 1, notes } = req.body;
    const userId = req.user._id;

    if (!isValidObjectId(slotId)) {
      await session.abortTransaction();
      return sendError(res, 400, 'Invalid slot ID');
    }

    const startSlot = await Slot.findById(slotId).session(session);
    if (!startSlot) {
      await session.abortTransaction();
      return sendError(res, 404, 'Slot not found');
    }

    if (startSlot.isBooked) {
      await session.abortTransaction();
      return sendError(res, 409, 'This start time is already booked');
    }

    const existingBooking = await Booking.findOne({
      slotId,
      bookingStatus: { $in: ['pending', 'approved'] },
    }).session(session);

    if (existingBooking) {
      await session.abortTransaction();
      return sendError(res, 409, 'Booking conflict: slot already has an active booking');
    }

    const turf = await Turf.findById(startSlot.turfId).session(session);
    if (!turf || !turf.isActive) {
      await session.abortTransaction();
      return sendError(res, 404, 'Turf not found or inactive');
    }

    let slotsToBook;
    try {
      slotsToBook = await getConsecutiveSlots(
        startSlot.turfId,
        startSlot.date,
        startSlot,
        hours,
        session
      );
    } catch (err) {
      await session.abortTransaction();
      return sendError(res, 400, err.message);
    }

    const totalPrice = turf.pricePerHour * hours;
    const slotIds = slotsToBook.map((s) => s._id);

    for (const slot of slotsToBook) {
      slot.isBooked = true;
      await slot.save({ session });
    }

    const [booking] = await Booking.create(
      [
        {
          userId,
          turfId: startSlot.turfId,
          slotId,
          slotIds,
          hours,
          totalPrice,
          notes: notes || '',
          bookingStatus: 'pending',
        },
      ],
      { session }
    );

    await session.commitTransaction();

    const populated = await Booking.findById(booking._id)
      .populate('turfId', 'name location pricePerHour')
      .populate('slotId', 'date startTime endTime');

    sendSuccess(res, 201, 'Booking created successfully', { booking: populated });
  } catch (error) {
    await session.abortTransaction();

    if (error.code === 11000) {
      return sendError(res, 409, 'Booking conflict: slot already booked');
    }
    sendError(res, 500, error.message);
  } finally {
    session.endSession();
  }
};

/**
 * GET /api/bookings
 * Get booking history for the authenticated user.
 */
const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ userId: req.user._id })
      .populate('turfId', 'name location pricePerHour images')
      .populate('slotId', 'date startTime endTime')
      .sort({ createdAt: -1 });

    sendSuccess(res, 200, 'Bookings retrieved', { bookings });
  } catch (error) {
    sendError(res, 500, error.message);
  }
};

/**
 * PUT /api/bookings/:id/cancel
 * Cancel a booking (user can cancel pending or approved bookings).
 */
const cancelBooking = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      await session.abortTransaction();
      return sendError(res, 400, 'Invalid booking ID');
    }

    const booking = await Booking.findById(id).session(session);
    if (!booking) {
      await session.abortTransaction();
      return sendError(res, 404, 'Booking not found');
    }

    // Users can only cancel their own bookings
    if (booking.userId.toString() !== req.user._id.toString()) {
      await session.abortTransaction();
      return sendError(res, 403, 'You can only cancel your own bookings');
    }

    if (!['pending', 'approved'].includes(booking.bookingStatus)) {
      await session.abortTransaction();
      return sendError(res, 400, `Cannot cancel a ${booking.bookingStatus} booking`);
    }

    booking.bookingStatus = 'cancelled';
    await booking.save({ session });

    const slotsToRelease =
      booking.slotIds && booking.slotIds.length > 0 ? booking.slotIds : [booking.slotId];

    for (const id of slotsToRelease) {
      await Slot.findByIdAndUpdate(id, { isBooked: false }, { session });
    }

    await session.commitTransaction();

    sendSuccess(res, 200, 'Booking cancelled successfully', { booking });
  } catch (error) {
    await session.abortTransaction();
    sendError(res, 500, error.message);
  } finally {
    session.endSession();
  }
};

module.exports = { createBooking, getMyBookings, cancelBooking };
