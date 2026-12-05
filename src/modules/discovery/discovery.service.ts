import { OfferService } from '../offers/offer.service';
import type {
  DiscoveryFeedQuery,
  DiscoveryFeedResponse,
  DiscoveryItem,
} from './discovery.types';
import { PAGINATION } from '../../config/constants';

const STAGE1_NOTE =
  'Stage 1 discovery feed projects BANK offers only. Events, places, and businesses will be additive later. /api/offers remains bank-only.';

export class DiscoveryService {
  constructor(private offerService: OfferService = new OfferService()) {}

  public async getFeed(query: DiscoveryFeedQuery = {}): Promise<DiscoveryFeedResponse> {
    const limit = Math.min(
      Math.max(query.limit ?? PAGINATION.DEFAULT_LIMIT, 1),
      PAGINATION.MAX_LIMIT
    );
    const offset = Math.max(query.offset ?? 0, 0);

    // Future types return empty until those tables exist.
    if (query.type && query.type !== 'OFFER') {
      return { items: [], total: 0, limit, offset, note: STAGE1_NOTE };
    }

    const page = await this.offerService.getPublishedOffers({ limit, offset });
    const items: DiscoveryItem[] = page.items.map((offer) => ({
      id: offer.id,
      type: 'OFFER',
      source_type: 'BANK',
      title: offer.title,
      subtitle: offer.canonical_merchant || offer.merchant_name,
      href: `/offers/${offer.id}`,
      image_url: offer.image_url ?? null,
      category: offer.category,
      bank: offer.bank,
      discount_percentage: offer.discount_percentage,
      discount_qualifier: offer.discount_qualifier ?? null,
      location_precision: offer.location_precision ?? null,
      valid_to: offer.valid_to,
    }));

    return {
      items,
      total: page.total,
      limit: page.limit,
      offset: page.offset,
      note: STAGE1_NOTE,
    };
  }
}
