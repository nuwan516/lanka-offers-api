import { Request, Response } from 'express';
import { SubmitOfferService } from './submit-offer.service';

export class SubmitOfferController {
  constructor(private service: SubmitOfferService = new SubmitOfferService()) {}

  public async getPublic(req: Request, res: Response): Promise<void> {
    const result = await this.service.getPublicPrompt();
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    res.setHeader('Vary', 'Accept-Encoding, Origin');
    res.json(result);
  }
}
