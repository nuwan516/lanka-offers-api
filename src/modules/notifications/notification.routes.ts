import { Router } from 'express';
import { NotificationController } from './notification.controller';

const router = Router();
const controller = new NotificationController();

router.get('/notifications', (req, res, next) => {
  controller.list(req, res).catch(next);
});

router.post('/notifications/:id/read', (req, res, next) => {
  controller.markRead(req, res).catch(next);
});

router.post('/devices/register', (req, res, next) => {
  controller.registerDevice(req, res).catch(next);
});

export const notificationRoutes = router;
