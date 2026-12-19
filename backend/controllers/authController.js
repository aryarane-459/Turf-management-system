/**
 * Authentication controller.
 * Handles user registration and login.
 */

const User = require('../models/User');
const { generateToken } = require('../utils/jwt');
const { sendSuccess, sendError } = require('../utils/helpers');

/**
 * POST /api/register
 * Register a new user account.
 */
const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Check if email already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return sendError(res, 409, 'Email is already registered');
    }

    const user = await User.create({ name, email, password });

    const token = generateToken(user);

    sendSuccess(res, 201, 'Registration successful', {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token,
    });
  } catch (error) {
    if (error.code === 11000) {
      return sendError(res, 409, 'Email is already registered');
    }
    sendError(res, 500, error.message);
  }
};

/**
 * POST /api/login
 * Authenticate user and return JWT.
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return sendError(res, 401, 'Invalid email or password');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendError(res, 401, 'Invalid email or password');
    }

    const token = generateToken(user);

    sendSuccess(res, 200, 'Login successful', {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token,
    });
  } catch (error) {
    sendError(res, 500, error.message);
  }
};

/**
 * POST /api/admin/login
 * Authenticate only admin users and return JWT.
 */
const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return sendError(res, 401, 'Invalid email or password');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendError(res, 401, 'Invalid email or password');
    }

    if (user.role !== 'admin') {
      return sendError(res, 403, 'Access denied. Admin account required');
    }

    const token = generateToken(user);

    sendSuccess(res, 200, 'Admin login successful', {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token,
    });
  } catch (error) {
    sendError(res, 500, error.message);
  }
};

/**
 * GET /api/me
 * Get current authenticated user profile.
 */
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('favorites');
    sendSuccess(res, 200, 'Profile retrieved', {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone || '',
        preferredSport: user.preferredSport || 'Football',
        preferredTime: user.preferredTime || 'Evening (6 PM - 10 PM)',
        preferredBudget: user.preferredBudget || 1200,
        preferredLocation: user.preferredLocation || 'Mumbai',
        favorites: user.favorites || [],
      },
    });
  } catch (error) {
    sendError(res, 500, error.message);
  }
};

/**
 * PUT /api/me
 * Update authenticated user profile settings.
 */
const updateProfile = async (req, res) => {
  try {
    const { name, phone, preferredSport, preferredTime, preferredBudget, preferredLocation } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) return sendError(res, 404, 'User not found');

    if (name) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (preferredSport) user.preferredSport = preferredSport;
    if (preferredTime) user.preferredTime = preferredTime;
    if (preferredBudget !== undefined) user.preferredBudget = Number(preferredBudget);
    if (preferredLocation) user.preferredLocation = preferredLocation;

    await user.save();

    sendSuccess(res, 200, 'Profile updated successfully', { user });
  } catch (error) {
    sendError(res, 500, error.message);
  }
};

/**
 * POST /api/me/favorites/:turfId
 * Toggle turf in user's favorites list.
 */
const toggleFavorite = async (req, res) => {
  try {
    const { turfId } = req.params;
    const user = await User.findById(req.user._id);

    if (!user) return sendError(res, 404, 'User not found');

    const index = user.favorites.indexOf(turfId);
    let isFavorite = false;

    if (index > -1) {
      user.favorites.splice(index, 1);
    } else {
      user.favorites.push(turfId);
      isFavorite = true;
    }

    await user.save();
    sendSuccess(res, 200, isFavorite ? 'Added to favorites' : 'Removed from favorites', {
      isFavorite,
      favorites: user.favorites,
    });
  } catch (error) {
    sendError(res, 500, error.message);
  }
};

module.exports = { register, login, adminLogin, getMe, updateProfile, toggleFavorite };
