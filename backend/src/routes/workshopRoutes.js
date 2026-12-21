const { Router } = require('express');
const { authenticate, requireRole } = require('../middleware/authAdmin');
const controller = require('../controllers/workshopController');

const router = Router();

function wrap(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch((error) => {
      if (res.headersSent) return next(error);
      const status = Number(error.statusCode) || 500;
      const message = status === 500 ? 'Não foi possível concluir a operação.' : error.message;
      return res.status(status).json({ error: message });
    });
  };
}

router.use(authenticate);
router.use(requireRole(['admin', 'production_manager']));
router.get('/catalog/status', wrap(controller.status));
router.get('/catalog/items', wrap(controller.catalogItems));
router.get('/catalog/base-products', wrap(controller.baseProducts));
router.get('/catalog/base-products/:everestItemId/composition', wrap(controller.composition));
router.get('/products', wrap(controller.list));
router.post('/products', wrap(controller.create));
router.get('/compare', wrap(controller.compare));
router.get('/products/:id', wrap(controller.get));
router.put('/products/:id', wrap(controller.update));
router.delete('/products/:id', wrap(controller.remove));
router.post('/products/:id/duplicate', wrap(controller.duplicate));
router.post('/products/:id/refresh-costs', wrap(controller.refreshCosts));

module.exports = router;
