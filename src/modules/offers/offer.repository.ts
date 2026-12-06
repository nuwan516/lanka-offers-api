import { db } from '../../infrastructure/db/db-client';
import { PAGINATION } from '../../config/constants';
import {
  NearbyOffersQueryOptions,
  OfferListQueryOptions,
  PaginatedResult,
  PublicOfferDetail,
  PublicOfferSummary,
} from './offer.types';
import { buildNearbyOffersQuery } from './nearby-query';

const PUBLIC_SUMMARY_COLUMNS = `
  o.id, o.unique_id, o.bank, o.source_url, o.title, o.category, o.card_type,
  o.merchant_name, o.merchant_location, o.canonical_merchant, o.location_scope,
  o.merchant_id,
  m.logo_url AS merchant_logo_url,
  CASE
    WHEN b.logo_url ILIKE '%clearbit%' THEN NULL
    ELSE b.logo_url
  END AS bank_logo_url,
  o.discount_percentage, o.valid_from, o.valid_to, o.card_eligibility,
  o.geo_locations, o.geo_status, o.db_status,
  COALESCE(
    o.description,
    o.title
  ) AS description,
  o.terms,
  o.min_spend, o.max_discount, o.max_bill_value, o.installment_plans,
  o.recurrence, o.booking_required, o.booking_phone, o.pdf_terms_url, o.image_url,
  o.created_at, o.updated_at
`;

const PUBLIC_DETAIL_COLUMNS = PUBLIC_SUMMARY_COLUMNS;

const PUBLIC_FROM = `
  FROM offers o
  LEFT JOIN merchants m ON m.id = o.merchant_id AND m.status IN ('ACTIVE', 'DRAFT')
  LEFT JOIN banks b ON b.code = o.bank
`;

/** Accept YYYY-MM-DD only; reject anything else so bad query params cannot inject. */
function parseIsoDate(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const t = Date.parse(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(t)) return null;
  return trimmed;
}

export class OfferRepository {
  public async findPublishedOffers(
    options: OfferListQueryOptions
  ): Promise<PaginatedResult<PublicOfferSummary>> {
    const conditions: string[] = ["o.db_status = 'PUBLISHED'"];
    const params: unknown[] = [];
    let paramIndex = 1;

    const activeFrom = parseIsoDate(options.activeFrom);
    const activeTo = parseIsoDate(options.activeTo);
    if (activeFrom || activeTo) {
      // Overlap with [activeFrom, activeTo]; default open ends to the other bound / today.
      const from = activeFrom ?? activeTo!;
      const to = activeTo ?? activeFrom!;
      conditions.push(`(o.valid_from IS NULL OR o.valid_from <= $${paramIndex++})`);
      params.push(to);
      conditions.push(`(o.valid_to IS NULL OR o.valid_to >= $${paramIndex++})`);
      params.push(from);
    } else {
      conditions.push('(o.valid_to IS NULL OR o.valid_to >= CURRENT_DATE)');
    }

    if (options.bank) {
      conditions.push(`o.bank = $${paramIndex++}`);
      params.push(options.bank.toLowerCase());
    }

    if (options.category) {
      conditions.push(`o.category ILIKE $${paramIndex++}`);
      params.push(options.category);
    }

    if (options.locationScope) {
      conditions.push(`o.location_scope = $${paramIndex++}`);
      params.push(options.locationScope);
    }

    if (options.merchant) {
      // Exact name/slug/alias only — fuzzy ILIKE pulled sibling merchants
      // (e.g. "Softlogic Glomark / www.glomark.lk") into the same page.
      const merchantClean = options.merchant.trim();
      conditions.push(
        `(
          LOWER(COALESCE(o.canonical_merchant, o.merchant_name)) = LOWER($${paramIndex})
          OR LOWER(o.canonical_merchant) = LOWER($${paramIndex})
          OR LOWER(o.merchant_name) = LOWER($${paramIndex})
          OR LOWER(m.slug) = LOWER($${paramIndex})
          OR LOWER(m.display_name) = LOWER($${paramIndex})
          OR o.merchant_id IN (
            SELECT mx.id FROM merchants mx
            LEFT JOIN merchant_aliases ax ON ax.merchant_id = mx.id
            WHERE LOWER(mx.display_name) = LOWER($${paramIndex})
               OR LOWER(mx.slug) = LOWER($${paramIndex})
               OR LOWER(ax.alias) = LOWER($${paramIndex})
          )
        )`
      );
      params.push(merchantClean);
      paramIndex += 1;
    }

    if (options.search) {
      conditions.push(
        `(o.title ILIKE $${paramIndex} OR o.merchant_name ILIKE $${paramIndex} OR o.canonical_merchant ILIKE $${paramIndex} OR m.display_name ILIKE $${paramIndex})`
      );
      params.push(`%${options.search}%`);
      paramIndex++;
    }

    const whereSql = `WHERE ${conditions.join(' AND ')}`;

    const limit = Math.min(
      Math.max(options.limit ?? PAGINATION.DEFAULT_LIMIT, 1),
      PAGINATION.MAX_LIMIT
    );
    const offset = Math.max(options.offset ?? PAGINATION.DEFAULT_OFFSET, 0);

    const dataSql = `
      SELECT ${PUBLIC_SUMMARY_COLUMNS}
      ${PUBLIC_FROM}
      ${whereSql}
      ORDER BY o.updated_at DESC, o.id ASC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    const countSql = `
      SELECT COUNT(*)::int AS count
      ${PUBLIC_FROM}
      ${whereSql}
    `;

    const [dataRes, countRes] = await Promise.all([
      db.query<PublicOfferSummary>(dataSql, [...params, limit, offset]),
      db.query<{ count: number }>(countSql, params),
    ]);

    return {
      items: dataRes.rows,
      total: countRes.rows[0]?.count ?? 0,
      limit,
      offset,
    };
  }

  /**
   * Nearby discovery via rewrite `offer_branches` + PostGIS GIST.
   * Kept in sync by admin `syncOfferBranches` (publish / geocode / upsert).
   * SQL lives in nearby-query.ts; Stage 1 always checks current database visibility.
   */
  public async findNearbyOffers(
    options: NearbyOffersQueryOptions
  ): Promise<PaginatedResult<PublicOfferSummary>> {
    const radius = Math.min(Math.max(options.radius ?? 25, 0.5), 100);
    const limit = Math.min(
      Math.max(options.limit ?? PAGINATION.DEFAULT_LIMIT, 1),
      PAGINATION.MAX_LIMIT
    );
    const offset = Math.max(options.offset ?? PAGINATION.DEFAULT_OFFSET, 0);

    const { sql, params } = buildNearbyOffersQuery(options, radius, limit, offset);
    const dataRes = await db.query<PublicOfferSummary & { total_count: number }>(sql, params);

    const result: PaginatedResult<PublicOfferSummary> = {
      items: dataRes.rows.map(({ total_count: _total, ...row }) => row),
      total: dataRes.rows[0]?.total_count ?? 0,
      limit,
      offset,
    };

    return result;
  }

  public async findPublishedOfferById(idOrUniqueId: string): Promise<PublicOfferDetail | null> {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrUniqueId);

    const condition = isUuid ? 'o.id = $1' : 'o.unique_id = $1';

    const sql = `
      SELECT ${PUBLIC_DETAIL_COLUMNS}
      ${PUBLIC_FROM}
      WHERE ${condition}
        AND o.db_status = 'PUBLISHED'
        AND (o.valid_to IS NULL OR o.valid_to >= CURRENT_DATE)
      LIMIT 1
    `;

    const result = await db.query<PublicOfferDetail>(sql, [idOrUniqueId]);
    return result.rows[0] ?? null;
  }
}
