export interface CardEligibilityDto {
  cardTypes: string[];
  networks: string[];
  includedCards: string[];
  excludedCards: string[];
  restrictions: string[];
}

export interface GeoLocationDto {
  name?: string;
  district?: string;
  city?: string;
  address?: string;
  lat?: number;
  lng?: number;
  confidence?: number;
}

export interface InstallmentPlanDto {
  months: number;
  interestRate?: number;
  minAmount?: number;
  handlingFee?: number | null;
  description?: string;
}

export interface RecurrenceDto {
  type?: string;
  days?: string[];
  description?: string;
}

/** Content taxonomy for public discovery. `/api/offers` is always BANK. */
export type OfferSourceType = 'BANK';

export type DiscountQualifier = 'EXACT' | 'UP_TO' | 'UNSPECIFIED';

/** Coarse pin/place precision for clients — never invent BRANCH for ONLINE. */
export type LocationPrecision = 'BRANCH' | 'AREA' | 'ONLINE' | 'NATIONWIDE';

export interface PublicOfferSummary {
  id: string;
  unique_id: string;
  bank: string;
  source_url: string | null;
  title: string;
  category: string | null;
  card_type: string | null;
  merchant_name: string | null;
  merchant_location: string | null;
  canonical_merchant: string | null;
  /** Linked shop/brand entity (nullable until backfilled). */
  merchant_id?: string | null;
  merchant_logo_url?: string | null;
  bank_logo_url?: string | null;
  location_scope: string | null;
  discount_percentage: string | null;
  valid_from: string | null;
  valid_to: string | null;
  card_eligibility: CardEligibilityDto | null;
  geo_locations: GeoLocationDto[];
  geo_status: string | null;
  db_status: 'PUBLISHED';
  description?: string | null;
  terms?: string | null;
  min_spend?: number | null;
  max_discount?: number | null;
  max_bill_value?: number | null;
  installment_plans?: InstallmentPlanDto[];
  recurrence?: RecurrenceDto | null;
  booking_required?: boolean;
  booking_phone?: string | null;
  pdf_terms_url?: string | null;
  image_url?: string | null;
  distance_km?: number | null;
  matched_branch_name?: string | null;
  matched_branch_address?: string | null;
  created_at: string;
  updated_at: string;
  /** Additive: always BANK on this endpoint. */
  source_type?: OfferSourceType;
  /** Additive: EXACT | UP_TO from bank wording, else UNSPECIFIED. */
  discount_qualifier?: DiscountQualifier;
  /** Additive: BRANCH | AREA | ONLINE | NATIONWIDE. */
  location_precision?: LocationPrecision;
}

export type PublicOfferDetail = PublicOfferSummary;

export interface OfferListQueryOptions {
  bank?: string;
  category?: string;
  search?: string;
  merchant?: string;
  locationScope?: string;
  /** Inclusive calendar date (YYYY-MM-DD). Overlap filter with valid_from/valid_to. */
  activeFrom?: string;
  /** Inclusive calendar date (YYYY-MM-DD). Overlap filter with valid_from/valid_to. */
  activeTo?: string;
  limit?: number;
  offset?: number;
}

export interface NearbyOffersQueryOptions {
  lat: number;
  lng: number;
  radius?: number;
  bank?: string;
  category?: string;
  search?: string;
  includeNationwide?: boolean;
  limit?: number;
  offset?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}
