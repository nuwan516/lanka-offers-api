import { Router } from 'express';
import { SiteEffectsController } from './site-effects.controller';

const router = Router();
const controller = new SiteEffectsController();

router.get('/site-effects', (req, res, next) => {
  controller.getPublic(req, res).catch(next);
});

export const siteEffectsRoutes = router;
