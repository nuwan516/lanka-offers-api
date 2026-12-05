import { Router } from 'express';
import { DiscoveryController } from './discovery.controller';

const router = Router();
const controller = new DiscoveryController();

/** Additive mixed feed. Does not replace `/api/offers` (bank-only). */
router.get('/discovery', (req, res, next) => {
  controller.list(req, res).catch(next);
});

export const discoveryRoutes = router;
