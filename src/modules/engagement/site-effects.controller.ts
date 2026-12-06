import { Request, Response } from 'express';
import { SiteEffectsService } from './site-effects.service';

export class SiteEffectsController {
  constructor(private service: SiteEffectsService = new SiteEffectsService()) {}

  public async getPublic(_req: Request, res: Response): Promise<void> {
    const result = await this.service.getPublicEffect();
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    res.setHeader('Vary', 'Accept-Encoding, Origin');
    res.json(result);
  }
}
