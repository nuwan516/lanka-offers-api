import { Router } from 'express';
import { SubmitOfferController } from './submit-offer.controller';

const router = Router();
const controller = new SubmitOfferController();

router.get('/submit-offer-prompt', (req, res, next) => {
  controller.getPublic(req, res).catch(next);
});

export const submitOfferRoutes = router;
