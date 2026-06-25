/**
 * Authentication routes.
 */

const Router = require('../utils/router');
const { register, login, adminLogin, getMe } = require('../controllers/authController');
const { validateRegister, validateLogin } = require('../middleware/validation');
const { protect } = require('../middleware/auth');

const router = new Router();

router.post('/api/register', validateRegister, register);
router.post('/api/login', validateLogin, login);
router.post('/api/admin/login', validateLogin, adminLogin);
router.get('/api/me', protect, getMe);

module.exports = router;
