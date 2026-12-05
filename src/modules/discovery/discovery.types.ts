/**
 * Future mixed discovery feed types.
 * Bank offers stay on `/api/offers`. This module is additive scaffolding only.
 */

export type DiscoveryItemType = 'OFFER' | 'EVENT' | 'PLACE' | 'BUSINESS';

export type DiscoverySourceType = 'BANK' | 'MERCHANT' | 'SPONSORED' | 'OFFICIAL_PARTNER';

export interface DiscoveryItem {
  id: string;
  type: DiscoveryItemType;
  source_type: DiscoverySourceType;
  title: string;
  subtitle?: string | null;
  href: string;
  image_url?: string | null;
  category?: string | null;
  /** Present for bank offers projected into discovery. */
  bank?: string | null;
  discount_percentage?: string | null;
  discount_qualifier?: 'EXACT' | 'UP_TO' | 'UNSPECIFIED' | null;
  location_precision?: 'BRANCH' | 'AREA' | 'ONLINE' | 'NATIONWIDE' | null;
  valid_to?: string | null;
}

export interface DiscoveryFeedQuery {
  type?: DiscoveryItemType;
  limit?: number;
  offset?: number;
}

export interface DiscoveryFeedResponse {
  items: DiscoveryItem[];
  total: number;
  limit: number;
  offset: number;
  /**
   * Stage 1: feed is bank-offer projections only.
   * Events/Places/Businesses will appear here later — never inside `/api/offers`.
   */
  note: string;
}
