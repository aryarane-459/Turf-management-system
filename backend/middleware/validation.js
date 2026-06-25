/**
 * Input validation middleware and helpers.
 */

const { sendError } = require('../utils/helpers');

/**
 * Validate user registration fields.
 */
const validateRegister = (req, res) => {
  const { name, email, password } = req.body;
  const errors = {};

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters';
  }
  if (!email || typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)) {
    errors.email = 'Valid email is required';
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    errors.password = 'Password must be at least 6 characters';
  }

  if (Object.keys(errors).length > 0) {
    sendError(res, 400, 'Validation failed', errors);
    return;
  }

  req.body.name = name.trim();
  req.body.email = email.trim().toLowerCase();
};

/**
 * Validate user login fields.
 */
const validateLogin = (req, res) => {
  const { email, password } = req.body;
  const errors = {};

  if (!email || typeof email !== 'string') {
    errors.email = 'Email is required';
  }
  if (!password || typeof password !== 'string') {
    errors.password = 'Password is required';
  }

  if (Object.keys(errors).length > 0) {
    sendError(res, 400, 'Validation failed', errors);
    return;
  }

  req.body.email = email.trim().toLowerCase();
};

/**
 * Validate turf creation/update fields.
 */
const validateTurf = (req, res) => {
  const { name, location, description, pricePerHour } = req.body;
  const errors = {};

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.name = 'Turf name must be at least 2 characters';
  }
  if (!location || typeof location !== 'string' || location.trim().length < 2) {
    errors.location = 'Location is required';
  }
  if (!description || typeof description !== 'string' || description.trim().length < 10) {
    errors.description = 'Description must be at least 10 characters';
  }

  const price = Number(pricePerHour);
  if (isNaN(price) || price < 0) {
    errors.pricePerHour = 'Valid price per hour is required';
  }

  if (Object.keys(errors).length > 0) {
    sendError(res, 400, 'Validation failed', errors);
    return;
  }

  req.body.name = name.trim();
  req.body.location = location.trim();
  req.body.description = description.trim();
  req.body.pricePerHour = price;
  req.body.images = Array.isArray(req.body.images)
    ? req.body.images.filter((img) => typeof img === 'string' && img.trim())
    : [];
};

/**
 * Validate booking creation fields.
 */
const validateBooking = (req, res) => {
  const { slotId, hours } = req.body;
  const errors = {};

  if (!slotId || typeof slotId !== 'string') {
    errors.slotId = 'Slot ID is required';
  }

  if (hours !== undefined) {
    const parsed = Number(hours);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 12) {
      errors.hours = 'Hours must be an integer between 1 and 12';
    } else {
      req.body.hours = parsed;
    }
  } else {
    req.body.hours = 1;
  }

  if (Object.keys(errors).length > 0) {
    sendError(res, 400, 'Validation failed', errors);
    return;
  }
};

/**
 * Validate slot creation fields.
 */
const validateSlot = (req, res) => {
  const { turfId, date, startTime, endTime } = req.body;
  const errors = {};
  const { isValidTimeRange } = require('../utils/helpers');

  if (!turfId) errors.turfId = 'Turf ID is required';
  if (!date) errors.date = 'Date is required';
  if (!startTime || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(startTime)) {
    errors.startTime = 'Start time must be in HH:MM format';
  }
  if (!endTime || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(endTime)) {
    errors.endTime = 'End time must be in HH:MM format';
  }
  if (startTime && endTime && !isValidTimeRange(startTime, endTime)) {
    errors.timeRange = 'End time must be after start time';
  }

  if (Object.keys(errors).length > 0) {
    sendError(res, 400, 'Validation failed', errors);
    return;
  }
};

module.exports = {
  validateRegister,
  validateLogin,
  validateTurf,
  validateBooking,
  validateSlot,
};
