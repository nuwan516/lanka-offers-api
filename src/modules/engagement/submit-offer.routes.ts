import { Router } from 'express';
import { SubmitOfferController } from './submit-offer.controller';
import { FeedbackController } from './feedback.controller';

const router = Router();
const controller = new SubmitOfferController();
const feedback = new FeedbackController();

router.get('/submit-offer-prompt', (req, res, next) => {
  controller.getPublic(req, res).catch(next);
});

router.get('/feedback/questions', (req, res, next) => {
  feedback.questions(req, res).catch(next);
});

router.post('/feedback', (req, res, next) => {
  feedback.submit(req, res).catch(next);
});

export const submitOfferRoutes = router;
