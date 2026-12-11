import { Request, Response } from 'express';
import { BannerService } from './banner.service';

export class BannerController {
  constructor(private service: BannerService = new BannerService()) {}

  public async getActive(req: Request, res: Response): Promise<void> {
    const placement = typeof req.query.placement === 'string' ? req.query.placement : undefined;
    const lat = typeof req.query.lat === 'string' ? Number(req.query.lat) : NaN;
    const lng = typeof req.query.lng === 'string' ? Number(req.query.lng) : NaN;
    const coords =
      Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
        ? { lat, lng }
        : undefined;

    const result = await this.service.getActiveBanners(placement, coords);
    res.setHeader(
      'Cache-Control',
      coords ? 'private, max-age=30' : 'public, max-age=60, stale-while-revalidate=120'
    );
    res.setHeader('Vary', 'Accept-Encoding, Origin');
    res.json(result);
  }
}
