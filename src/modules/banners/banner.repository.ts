import { db } from '../../infrastructure/db/db-client';
import type { BannerPlacement, PublicBanner } from './banner.types';

interface BannerRow {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string | null;
  cta_text: string | null;
  cta_url: string | null;
  placement: BannerPlacement;
  priority: number;
  target_audience: string | null;
}

function mapBanner(row: BannerRow): PublicBanner {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    imageUrl: row.image_url,
    ctaText: row.cta_text,
    ctaUrl: row.cta_url,
    placement: row.placement,
    priority: row.priority,
    targetAudience: row.target_audience,
  };
}

export class BannerRepository {
  public async listActive(placement?: BannerPlacement): Promise<PublicBanner[]> {
    const result = await db.query<BannerRow>(
      `SELECT id, title, subtitle, image_url, cta_text, cta_url,
              placement, priority, target_audience
       FROM consumer_banners
       WHERE is_active = TRUE
         AND ($1::TEXT IS NULL OR placement = $1)
         AND (active_from IS NULL OR active_from <= NOW())
         AND (active_to IS NULL OR active_to >= NOW())
       ORDER BY priority ASC, updated_at DESC`,
      [placement ?? null]
    );
    return result.rows.map(mapBanner);
  }
}
