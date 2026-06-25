/**
 * Authentication and authorization middleware.
 */

const User = require('../models/User');
const { verifyToken } = require('../utils/jwt');
const { sendError } = require('../utils/helpers');

/**
 * Protect routes — requires valid JWT in Authorization header.
 * Attaches decoded user to req.user.
 */
const protect = async (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendError(res, 401, 'Access denied. No token provided.');
    return;
  }

  const token = authHeader.split(' ')[1];

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch {
    sendError(res, 401, 'Invalid or expired token.');
    return;
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    sendError(res, 401, 'User no longer exists.');
    return;
  }

  req.user = user;
};

/**
 * Restrict access to admin role only.
 * Must be used after protect middleware.
 */
const adminOnly = (req, res) => {
  if (!req.user || req.user.role !== 'admin') {
    sendError(res, 403, 'Access denied. Admin privileges required.');
  }
};

module.exports = { protect, adminOnly };
