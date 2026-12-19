/**
 * Admin routes (protected + admin role required).
 */

const Router = require('../utils/router');
const {
  createTurf,
  updateTurf,
  deleteTurf,
  getAllTurfsAdmin,
  createSlot,
  getSlots,
  deleteSlot,
  getAllBookings,
  updateBookingStatus,
  getDashboardStats,
  getAllUsersAdmin,
  seedAdmin,
} = require('../controllers/adminController');
const { validateTurf, validateSlot } = require('../middleware/validation');
const { protect, adminOnly } = require('../middleware/auth');

const router = new Router();

// Turf management
router.get('/api/admin/turfs', protect, adminOnly, getAllTurfsAdmin);
router.post('/api/admin/turfs', protect, adminOnly, validateTurf, createTurf);
router.put('/api/admin/turfs/:id', protect, adminOnly, validateTurf, updateTurf);
router.delete('/api/admin/turfs/:id', protect, adminOnly, deleteTurf);

// Slot management
router.get('/api/admin/slots', protect, adminOnly, getSlots);
router.post('/api/admin/slots', protect, adminOnly, validateSlot, createSlot);
router.delete('/api/admin/slots/:id', protect, adminOnly, deleteSlot);

// Booking management
router.get('/api/admin/bookings', protect, adminOnly, getAllBookings);
router.put('/api/admin/bookings/:id/status', protect, adminOnly, updateBookingStatus);

// User management
router.get('/api/admin/users', protect, adminOnly, getAllUsersAdmin);

// Dashboard
router.get('/api/admin/dashboard', protect, adminOnly, getDashboardStats);

// Dev helper — seed default admin
router.post('/api/admin/seed', seedAdmin);

module.exports = router;
