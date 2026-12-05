import { OfferRepository } from './offer.repository';
import {
  NearbyOffersQueryOptions,
  OfferListQueryOptions,
  PaginatedResult,
  PublicOfferDetail,
  PublicOfferSummary,
} from './offer.types';
import { AppError } from '../../shared/middleware/error-handler';
import { ERROR_CODES } from '../../config/constants';
import { assertBankOnlyOffer, enrichPublicOffer, enrichPublicOffers } from './offer-public-fields';

const PUBLIC_DETAIL_FIELDS = [
  'id', 'unique_id', 'bank', 'source_url',
  'title', 'category', 'card_type', 'merchant_name',
  'merchant_location', 'canonical_merchant', 'location_scope', 'discount_percentage',
  'valid_from', 'valid_to', 'card_eligibility', 'geo_locations',
  'geo_status', 'db_status', 'description', 'terms',
  'min_spend', 'max_discount', 'max_bill_value', 'installment_plans',
  'recurrence', 'booking_required', 'booking_phone', 'pdf_terms_url',
  'image_url', 'distance_km', 'matched_branch_name', 'matched_branch_address',
  'created_at', 'updated_at',
  'source_type', 'discount_qualifier', 'location_precision',
] as const;

export class OfferService {
  constructor(private repository: OfferRepository = new OfferRepository()) {}

  public async getPublishedOffers(options: OfferListQueryOptions): Promise<PaginatedResult<PublicOfferSummary>> {
    const page = await this.repository.findPublishedOffers(options);
    const items = enrichPublicOffers(page.items);
    for (const item of items) assertBankOnlyOffer(item);
    return { ...page, items };
  }

  public async getNearbyOffers(options: NearbyOffersQueryOptions): Promise<PaginatedResult<PublicOfferSummary>> {
    if (
      typeof options.lat !== 'number' ||
      isNaN(options.lat) ||
      options.lat < -90 ||
      options.lat > 90 ||
      typeof options.lng !== 'number' ||
      isNaN(options.lng) ||
      options.lng < -180 ||
      options.lng > 180
    ) {
      throw new AppError(
        'Valid lat (-90 to 90) and lng (-180 to 180) coordinates are required',
        400,
        ERROR_CODES.INVALID_QUERY
      );
    }

    const page = await this.repository.findNearbyOffers(options);
    const items = enrichPublicOffers(page.items);
    for (const item of items) assertBankOnlyOffer(item);
    return { ...page, items };
  }

  public async getPublishedOfferById(idOrUniqueId: string): Promise<PublicOfferDetail> {
    const trimmed = idOrUniqueId.trim();
    if (!trimmed) {
      throw new AppError('Offer identifier is required', 400, ERROR_CODES.INVALID_QUERY);
    }

    const offer = await this.repository.findPublishedOfferById(trimmed);
    if (!offer) {
      throw new AppError(
        `Offer not found or not published: ${trimmed}`,
        404,
        ERROR_CODES.OFFER_NOT_FOUND
      );
    }

    const enriched = enrichPublicOffer(offer);
    assertBankOnlyOffer(enriched);
    return Object.fromEntries(
      PUBLIC_DETAIL_FIELDS.filter((key) => key in enriched).map((key) => [key, enriched[key as keyof typeof enriched]])
    ) as unknown as PublicOfferDetail;
  }
}
