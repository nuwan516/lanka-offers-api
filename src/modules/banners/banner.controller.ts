import { Request, Response } from 'express';
import { BannerService } from './banner.service';

export class BannerController {
  constructor(private service: BannerService = new BannerService()) {}

  public async getActive(req: Request, res: Response): Promise<void> {
    const placement = typeof req.query.placement === 'string' ? req.query.placement : undefined;
    const result = await this.service.getActiveBanners(placement);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    res.setHeader('Vary', 'Accept-Encoding, Origin');
    res.json(result);
  }
}
