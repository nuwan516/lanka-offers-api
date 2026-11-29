import { AppError } from '../../shared/middleware/error-handler';
import { ERROR_CODES } from '../../config/constants';
import { BannerRepository } from './banner.repository';
import {
  BANNER_PLACEMENTS,
  type ActiveBannersResponse,
  type BannerPlacement,
} from './banner.types';

export class BannerService {
  constructor(private repository: BannerRepository = new BannerRepository()) {}

  public async getActiveBanners(placementRaw?: string): Promise<ActiveBannersResponse> {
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

    const items = await this.repository.listActive(placement);
    return { items, total: items.length };
  }
}
