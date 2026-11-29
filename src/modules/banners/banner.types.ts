export const BANNER_PLACEMENTS = [
  'homepage-hero',
  'top-bar',
  'mobile-drawer',
  'offers-list',
  'offer-detail',
] as const;

export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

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
}

export interface ActiveBannersResponse {
  items: PublicBanner[];
  total: number;
}
