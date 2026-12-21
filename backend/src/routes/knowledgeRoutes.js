const { Router } = require('express');
const {
  listArticles,
  getArticleById,
  getArticleBySlug,
  listCategories
} = require('../controllers/articleController');
const { authenticate } = require('../middleware/authAdmin');
const { getPoolSettings, listPoolParticipants } = require('../controllers/poolController');
const { getPowerBiConfiguration, getPurchaseSettings } = require('../controllers/settingsController');
const { searchKnowledge } = require('../controllers/knowledgeSearchController');

const router = Router();

router.use(authenticate);

router.get('/search', searchKnowledge);
router.get('/articles', listArticles);
router.get('/articles/id/:id', getArticleById);
router.get('/articles/:slug', getArticleBySlug);
router.get('/categories', listCategories);
router.get('/pool-ranking', listPoolParticipants);
router.get('/pool-settings', getPoolSettings);
router.get('/power-bi-config', getPowerBiConfiguration);
router.get('/purchase-settings', getPurchaseSettings);

module.exports = router;
