/**
 * Public turf routes.
 */

const Router = require('../utils/router');
const { getAllTurfs, getTurfById } = require('../controllers/turfController');

const router = new Router();

router.get('/api/turfs', getAllTurfs);
router.get('/api/turfs/:id', getTurfById);

module.exports = router;
