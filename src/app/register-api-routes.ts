import type { Express } from 'express';
import { healthRoutes } from '../modules/health/health.routes';
import { offerRoutes } from '../modules/offers/offer.routes';
import { merchantRoutes } from '../modules/merchants/merchant.routes';
import { bankRoutes } from '../modules/banks/bank.routes';
import { imageRoutes } from '../modules/images/image.routes';
import { bannerRoutes } from '../modules/banners/banner.routes';
import { notificationRoutes } from '../modules/notifications/notification.routes';
import { submitOfferRoutes } from '../modules/engagement/submit-offer.routes';
import { siteEffectsRoutes } from '../modules/engagement/site-effects.routes';
import { discoveryRoutes } from '../modules/discovery/discovery.routes';

/**
 * Registers all public API route modules in one place to keep app.ts focused
 * on middleware and lifecycle concerns.
 */
export function registerApiRoutes(app: Express): void {
  app.use('/api', healthRoutes);
  app.use('/api', offerRoutes);
  app.use('/api', merchantRoutes);
  app.use('/api', bankRoutes);
  app.use('/api', imageRoutes);
  app.use('/api', bannerRoutes);
  app.use('/api', notificationRoutes);
  app.use('/api', submitOfferRoutes);
  app.use('/api', siteEffectsRoutes);
  app.use('/api', discoveryRoutes);
}
