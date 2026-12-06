/**
 * Rewrite-schema nearby SQL builder (Stage 1 cutover).
 *
 * Contract with admin `syncOfferBranches`:
 * - Nearby reads denormalized `offer_branches` (PostGIS geography + GIST).
 * - Admin publish/geocode/upsert syncs branches from real coords only.
 * - ONLINE / UNRESOLVED never get branch rows (no false precision).
 * - NATIONWIDE / SELECTED_OUTLETS only appear when real outlet coords already exist.
 *
 * Public filters:
 * - Only PUBLISHED + unexpired offers.
 * - Always exclude ONLINE / UNRESOLVED even if a stale branch row existed.
 * - When includeNationwide=false, also exclude NATIONWIDE scope.
 */

import { NearbyOffersQueryOptions } from './offer.types';

export interface NearbyQueryBuildResult {
  sql: string;
  params: unknown[];
}

export function buildNearbyOffersQuery(
  options: NearbyOffersQueryOptions,
  radius: number,
  limit: number,
  offset: number
): NearbyQueryBuildResult {
  const conditions: string[] = [
    "o.db_status = 'PUBLISHED'",
    '(o.valid_to IS NULL OR o.valid_to >= CURRENT_DATE)',
    // Belt-and-suspenders: admin sync never invents these, but never surface them nearby.
    "(o.location_scope IS NULL OR o.location_scope NOT IN ('ONLINE', 'UNRESOLVED'))",
    // ST_DWithin on geography uses metres; GIST on offer_branches.geom.
    'ST_DWithin(b.geom, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography, $3 * 1000.0)',
  ];

  if (!options.includeNationwide) {
    conditions.push("(o.location_scope IS NULL OR o.location_scope <> 'NATIONWIDE')");
  }

  const params: unknown[] = [options.lat, options.lng, radius];
  let paramIndex = 4;

  if (options.bank) {
    conditions.push(`o.bank = $${paramIndex++}`);
    params.push(options.bank.toLowerCase());
  }

  if (options.category) {
    conditions.push(`o.category ILIKE $${paramIndex++}`);
    params.push(options.category);
  }

  if (options.search) {
    conditions.push(
      `(o.title ILIKE $${paramIndex} OR o.merchant_name ILIKE $${paramIndex} OR o.canonical_merchant ILIKE $${paramIndex})`
    );
    params.push(`%${options.search}%`);
    paramIndex++;
  }

  const whereSql = `WHERE ${conditions.join(' AND ')}`;

  const sql = `
      WITH matched AS (
        SELECT
          o.id,
          o.unique_id,
          o.bank,
          o.source_url,
          o.title,
          o.category,
          o.card_type,
          o.merchant_name,
          o.merchant_location,
          o.canonical_merchant,
          o.merchant_id,
          m.logo_url AS merchant_logo_url,
          CASE
            WHEN bk.logo_url ILIKE '%clearbit%' THEN NULL
            ELSE bk.logo_url
          END AS bank_logo_url,
          o.location_scope,
          o.discount_percentage,
          o.valid_from,
          o.valid_to,
          o.card_eligibility,
          o.geo_locations,
          o.geo_status,
          o.db_status,
          o.image_url,
          o.description,
          o.booking_required,
          o.booking_phone,
          o.created_at,
          o.updated_at,
          b.branch_name,
          b.branch_address,
          (ST_Distance(b.geom, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography) / 1000.0) AS dist_km
        FROM offer_branches b
        INNER JOIN offers o ON o.id = b.offer_id
        LEFT JOIN merchants m ON m.id = o.merchant_id AND m.status IN ('ACTIVE', 'DRAFT')
        LEFT JOIN banks bk ON bk.code = o.bank
        ${whereSql}
      ),
      nearest_per_offer AS (
        SELECT DISTINCT ON (id)
          id, unique_id, bank, source_url, title, category, card_type,
          merchant_name, merchant_location, canonical_merchant, merchant_id,
          merchant_logo_url, bank_logo_url, location_scope,
          discount_percentage, valid_from, valid_to, card_eligibility,
          geo_locations, geo_status, db_status, image_url, description,
          booking_required, booking_phone, created_at, updated_at,
          ROUND(dist_km::numeric, 1)::float AS distance_km,
          branch_name AS matched_branch_name,
          branch_address AS matched_branch_address
        FROM matched
        ORDER BY id, dist_km ASC
      ),
      with_total AS (
        SELECT *, COUNT(*) OVER()::int AS total_count
        FROM nearest_per_offer
      )
      SELECT
        id, unique_id, bank, source_url, title, category, card_type,
        merchant_name, merchant_location, canonical_merchant, merchant_id,
        merchant_logo_url, bank_logo_url, location_scope,
        discount_percentage, valid_from, valid_to, card_eligibility,
        geo_locations, geo_status, db_status, image_url, description,
        booking_required, booking_phone, created_at, updated_at,
        distance_km, matched_branch_name, matched_branch_address, total_count
      FROM with_total
      ORDER BY distance_km ASC, id ASC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

  return { sql, params: [...params, limit, offset] };
}
