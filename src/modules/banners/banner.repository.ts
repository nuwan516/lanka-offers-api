import { db } from '../../infrastructure/db/db-client';
import { deriveDiscountQualifier } from '../offers/offer-public-fields';
import type {
  BannerFeaturedOffer,
  BannerPlacement,
  BannerType,
  FeaturedMode,
  PublicBanner,
} from './banner.types';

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
  banner_type: BannerType;
  badge_text: string | null;
  featured_mode: FeaturedMode | null;
  featured_offer_ids: string[] | null;
  featured_limit: number;
  background_color: string | null;
  text_color: string | null;
}

interface FeaturedOfferRow {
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
  valid_from: Date | string | null;
  valid_to: Date | string | null;
  title_for_qualifier: string | null;
  description_for_qualifier: string | null;
}

function toIsoDate(value: Date | string | null): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function mapFeaturedOffer(row: FeaturedOfferRow): BannerFeaturedOffer {
  return {
    id: row.id,
    unique_id: row.unique_id,
    title: row.title,
    bank: row.bank,
    category: row.category,
    merchant_name: row.merchant_name,
    merchant_logo_url: row.merchant_logo_url,
    bank_logo_url: row.bank_logo_url,
    discount_percentage: row.discount_percentage,
    image_url: row.image_url,
    valid_from: toIsoDate(row.valid_from),
    valid_to: toIsoDate(row.valid_to),
    discount_qualifier: deriveDiscountQualifier(
      row.discount_percentage,
      row.title_for_qualifier,
      row.description_for_qualifier
    ),
  };
}

function mapBanner(row: BannerRow, offers: BannerFeaturedOffer[] = []): PublicBanner {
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
    bannerType: row.banner_type ?? 'PROMOTIONAL',
    badgeText: row.badge_text,
    featuredMode: row.featured_mode,
    featuredLimit: row.featured_limit ?? 5,
    backgroundColor: row.background_color ?? null,
    textColor: row.text_color ?? null,
    offers,
  };
}

const FEATURED_SELECT = `
  o.id, o.unique_id, o.title, o.bank, o.category, o.merchant_name,
  m.logo_url AS merchant_logo_url,
  CASE
    WHEN b.logo_url ILIKE '%clearbit%' THEN NULL
    ELSE b.logo_url
  END AS bank_logo_url,
  o.discount_percentage::TEXT AS discount_percentage,
  o.image_url,
  o.valid_from, o.valid_to,
  o.title AS title_for_qualifier,
  o.description AS description_for_qualifier
`;

const FEATURED_FROM = `
  FROM offers o
  LEFT JOIN merchants m ON m.id = o.merchant_id AND m.status IN ('ACTIVE', 'DRAFT')
  LEFT JOIN banks b ON b.code = o.bank
`;

const PUBLISHED_UNEXPIRED = `
  o.db_status = 'PUBLISHED'
  AND (o.valid_to IS NULL OR o.valid_to >= (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Colombo')::date)
`;

export class BannerRepository {
  public async listActive(placement?: BannerPlacement): Promise<BannerRow[]> {
    const result = await db.query<BannerRow>(
      `SELECT id, title, subtitle, image_url, cta_text, cta_url,
              placement, priority, target_audience,
              banner_type, badge_text, featured_mode, featured_offer_ids, featured_limit,
              background_color, text_color
       FROM consumer_banners
       WHERE is_active = TRUE
         AND ($1::TEXT IS NULL OR placement = $1)
         AND (active_from IS NULL OR active_from <= NOW())
         AND (active_to IS NULL OR active_to >= NOW())
       ORDER BY priority ASC, updated_at DESC`,
      [placement ?? null]
    );
    return result.rows;
  }

  public async resolveFeaturedOffers(
    mode: FeaturedMode,
    offerIds: string[],
    limit: number,
    coords?: { lat: number; lng: number }
  ): Promise<BannerFeaturedOffer[]> {
    const capped = Math.min(Math.max(limit, 1), 5);

    if (mode === 'MANUAL') {
      if (offerIds.length === 0) return [];
      const result = await db.query<FeaturedOfferRow>(
        `SELECT ${FEATURED_SELECT}
         ${FEATURED_FROM}
         WHERE ${PUBLISHED_UNEXPIRED}
           AND o.id = ANY($1::UUID[])
         ORDER BY array_position($1::UUID[], o.id)
         LIMIT $2`,
        [offerIds, capped]
      );
      return result.rows.map(mapFeaturedOffer);
    }

    if (mode === 'NEARBY' && coords) {
      const result = await db.query<FeaturedOfferRow>(
        `SELECT ${FEATURED_SELECT}
         ${FEATURED_FROM}
         INNER JOIN (
           SELECT ob.offer_id,
                  MIN(ST_Distance(
                    ob.geom::geography,
                    ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
                  )) AS dist_m
           FROM offer_branches ob
           WHERE ob.geom IS NOT NULL
           GROUP BY ob.offer_id
         ) near_b ON near_b.offer_id = o.id
         WHERE ${PUBLISHED_UNEXPIRED}
           AND COALESCE(o.location_scope, '') NOT IN ('ONLINE', 'NATIONWIDE', 'SELECTED_OUTLETS', 'UNRESOLVED')
         ORDER BY near_b.dist_m ASC, o.discount_percentage DESC NULLS LAST
         LIMIT $3`,
        [coords.lng, coords.lat, capped]
      );
      if (result.rows.length > 0) {
        return result.rows.map(mapFeaturedOffer);
      }
      // Fall through to HIGHEST_DISCOUNT if no nearby pinned offers found.
    }

    if (mode === 'HIGHEST_DISCOUNT' || mode === 'NEARBY') {
      const result = await db.query<FeaturedOfferRow>(
        `SELECT ${FEATURED_SELECT}
         ${FEATURED_FROM}
         WHERE ${PUBLISHED_UNEXPIRED}
           AND o.discount_percentage IS NOT NULL
         ORDER BY o.discount_percentage DESC NULLS LAST, o.updated_at DESC
         LIMIT $1`,
        [capped]
      );
      return result.rows.map(mapFeaturedOffer);
    }

    // RECENTLY_PUBLISHED
    const result = await db.query<FeaturedOfferRow>(
      `SELECT ${FEATURED_SELECT}
       ${FEATURED_FROM}
       WHERE ${PUBLISHED_UNEXPIRED}
       ORDER BY o.updated_at DESC
       LIMIT $1`,
      [capped]
    );
    return result.rows.map(mapFeaturedOffer);
  }

  public mapBannerWithOffers(row: BannerRow, offers: BannerFeaturedOffer[]): PublicBanner {
    return mapBanner(row, offers);
  }
}
