export const BANNER_PLACEMENTS = [
  'homepage-hero',
  'top-bar',
  'mobile-drawer',
  'offers-list',
  'offer-detail',
] as const;

export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

export const BANNER_TYPES = ['PROMOTIONAL', 'FEATURED_OFFERS', 'MIXED'] as const;
export type BannerType = (typeof BANNER_TYPES)[number];

export const FEATURED_MODES = ['MANUAL', 'HIGHEST_DISCOUNT', 'RECENTLY_PUBLISHED', 'NEARBY'] as const;
export type FeaturedMode = (typeof FEATURED_MODES)[number];

/** Max slides the homepage hero should render after expanding featured offers. */
export const MAX_HERO_SLIDES = 5;

/** Compact offer payload for FEATURED_OFFERS slides (snake_case matches /api/offers). */
export interface BannerFeaturedOffer {
  id: string;
  unique_id: string;
  title: string;
  bank: string;
  category: string | null;
  merchant_name: string | null;
  merchant_logo_url: string | null;
  bank_logo_url: string | null;
  discount_percentage: string | null;
  image_url: string | null;
  valid_from: string | null;
  valid_to: string | null;
  discount_qualifier?: 'EXACT' | 'UP_TO' | 'UNSPECIFIED';
}

/** Public banner payload — matches admin PublicBanner / web+mobile clients. */
export interface PublicBanner {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  ctaText: string | null;
  ctaUrl: string | null;
  placement: BannerPlacement;
  priority: number;
  targetAudience: string | null;
  bannerType: BannerType;
  badgeText: string | null;
  featuredMode: FeaturedMode | null;
  featuredLimit: number;
  backgroundColor: string | null;
  textColor: string | null;
  /** Resolved for FEATURED_OFFERS and MIXED; empty for PROMOTIONAL. */
  offers: BannerFeaturedOffer[];
}

export interface ActiveBannersResponse {
  items: PublicBanner[];
  total: number;
}
