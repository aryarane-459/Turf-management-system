/**
 * AI API Routes.
 */

const Router = require('../utils/router');
const {
  getAiRecommendations,
  handleAiChat,
  getAiReviewSummary,
  getAiAnalytics,
  getAiPricingSuggestions,
} = require('../controllers/aiController');
const { protect, adminOnly } = require('../middleware/auth');

const router = new Router();

router.post('/api/ai/recommendations', getAiRecommendations);
router.post('/api/ai/chat', handleAiChat);
router.get('/api/ai/review-summary', getAiReviewSummary);
router.get('/api/ai/analytics', protect, adminOnly, getAiAnalytics);
router.get('/api/ai/pricing-suggestions', protect, adminOnly, getAiPricingSuggestions);

module.exports = router;
