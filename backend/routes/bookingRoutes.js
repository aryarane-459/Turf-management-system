/**
 * User booking routes (protected).
 */

const Router = require('../utils/router');
const {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
} = require('../controllers/bookingController');
const { validateBooking } = require('../middleware/validation');
const { protect } = require('../middleware/auth');

const router = new Router();

router.post('/api/bookings', protect, validateBooking, createBooking);
router.get('/api/bookings', protect, getMyBookings);
router.get('/api/bookings/:id', protect, getBookingById);
router.put('/api/bookings/:id/cancel', protect, cancelBooking);

module.exports = router;
