import { AppError } from '../../shared/middleware/error-handler';
import { ERROR_CODES } from '../../config/constants';
import { BannerRepository } from './banner.repository';
import {
  BANNER_PLACEMENTS,
  type ActiveBannersResponse,
  type BannerPlacement,
  type PublicBanner,
} from './banner.types';

export class BannerService {
  constructor(private repository: BannerRepository = new BannerRepository()) {}

  public async getActiveBanners(
    placementRaw?: string,
    coords?: { lat: number; lng: number }
  ): Promise<ActiveBannersResponse> {
    let placement: BannerPlacement | undefined;
    if (placementRaw != null && placementRaw !== '') {
      if (!(BANNER_PLACEMENTS as readonly string[]).includes(placementRaw)) {
        throw new AppError(
          `Invalid placement. Allowed: ${BANNER_PLACEMENTS.join(', ')}`,
          400,
          ERROR_CODES.INVALID_QUERY
        );
      }
      placement = placementRaw as BannerPlacement;
    } else {
      placement = 'homepage-hero';
    }

    const rows = await this.repository.listActive(placement);
    const items: PublicBanner[] = [];

    for (const row of rows) {
      if (
        (row.banner_type === 'FEATURED_OFFERS' || row.banner_type === 'MIXED') &&
        row.featured_mode
      ) {
        const offers = await this.repository.resolveFeaturedOffers(
          row.featured_mode,
          row.featured_offer_ids ?? [],
          row.featured_limit ?? 5,
          coords
        );
        items.push(this.repository.mapBannerWithOffers(row, offers));
      } else {
        items.push(this.repository.mapBannerWithOffers(row, []));
      }
    }

    return { items, total: items.length };
  }
}
