import { Request, Response } from 'express';
import { DiscoveryService } from './discovery.service';
import type { DiscoveryItemType } from './discovery.types';

const ALLOWED_TYPES = new Set<DiscoveryItemType>(['OFFER', 'EVENT', 'PLACE', 'BUSINESS']);

export class DiscoveryController {
  constructor(private service: DiscoveryService = new DiscoveryService()) {}

  public async list(req: Request, res: Response): Promise<void> {
    const typeRaw = typeof req.query.type === 'string' ? req.query.type.toUpperCase() : undefined;
    const type =
      typeRaw && ALLOWED_TYPES.has(typeRaw as DiscoveryItemType)
        ? (typeRaw as DiscoveryItemType)
        : undefined;

    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : undefined;
    const offset = req.query.offset ? parseInt(String(req.query.offset), 10) : undefined;

    const result = await this.service.getFeed({
      type,
      limit: Number.isFinite(limit) ? limit : undefined,
      offset: Number.isFinite(offset) ? offset : undefined,
    });

    res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=30');
    res.setHeader('Vary', 'Accept-Encoding, Origin');
    res.json(result);
  }
}
