import { Router } from 'express';
import { BannerController } from './banner.controller';

const router = Router();
const controller = new BannerController();

router.get('/banners/active', (req, res, next) => {
  controller.getActive(req, res).catch(next);
});

export const bannerRoutes = router;
