import { db } from '../../infrastructure/db/db-client';

export interface MerchantSummaryDto {
  id: string | null;
  slug: string | null;
  name: string;
  logo_url: string | null;
  cover_image_url: string | null;
  category: string | null;
  offer_count: number;
  banks: string[];
  aliases: string[];
}

/** Scrape junk that is not a real shop name (e.g. DFCC/PABC domain leftovers). */
const JUNK_MERCHANT_NAME_SQL = `
  LOWER(TRIM($NAME$)) NOT IN ('www', 'http', 'https', 'com', 'lk', 'www.')
  AND TRIM($NAME$) !~* '^[wW]{3}$'
`;

function junkNameClause(columnExpr: string): string {
  return JUNK_MERCHANT_NAME_SQL.replaceAll('$NAME$', columnExpr);
}

/** First non-empty offer image in the grouped row set (safe under GROUP BY). */
const COVER_IMAGE_AGG = `
  (ARRAY_AGG(o.image_url ORDER BY o.updated_at DESC NULLS LAST, o.id ASC)
    FILTER (WHERE o.image_url IS NOT NULL AND TRIM(o.image_url) <> ''))[1]
`;

export class MerchantRepository {
  public async getMerchantSummaries(): Promise<MerchantSummaryDto[]> {
    const sql = `
      WITH linked AS (
        SELECT
          m.id,
          m.slug,
          m.display_name AS name,
          m.logo_url,
          ${COVER_IMAGE_AGG} AS cover_image_url,
          mode() WITHIN GROUP (ORDER BY o.category) AS category,
          COUNT(*)::int AS offer_count,
          ARRAY_AGG(DISTINCT o.bank ORDER BY o.bank) AS banks,
          COALESCE(
            (
              SELECT ARRAY_AGG(a.alias ORDER BY a.alias)
              FROM merchant_aliases a
              WHERE a.merchant_id = m.id
                AND LOWER(a.alias) <> LOWER(m.display_name)
            ),
            ARRAY[]::text[]
          ) AS aliases
        FROM merchants m
        INNER JOIN offers o ON o.merchant_id = m.id
        WHERE m.status IN ('ACTIVE', 'DRAFT')
          AND o.db_status = 'PUBLISHED'
          AND (o.valid_to IS NULL OR o.valid_to >= CURRENT_DATE)
          AND ${junkNameClause('m.display_name')}
        GROUP BY m.id, m.slug, m.display_name, m.logo_url
      ),
      unlinked AS (
        SELECT
          NULL::uuid AS id,
          NULL::text AS slug,
          COALESCE(o.canonical_merchant, o.merchant_name) AS name,
          NULL::text AS logo_url,
          ${COVER_IMAGE_AGG} AS cover_image_url,
          o.category,
          COUNT(*)::int AS offer_count,
          ARRAY_AGG(DISTINCT o.bank ORDER BY o.bank) AS banks,
          ARRAY_REMOVE(
            ARRAY_AGG(DISTINCT o.merchant_name),
            COALESCE(o.canonical_merchant, o.merchant_name)
          ) AS aliases
        FROM offers o
        WHERE o.merchant_id IS NULL
          AND o.db_status = 'PUBLISHED'
          AND (o.valid_to IS NULL OR o.valid_to >= CURRENT_DATE)
          AND COALESCE(o.canonical_merchant, o.merchant_name) IS NOT NULL
          AND ${junkNameClause('COALESCE(o.canonical_merchant, o.merchant_name)')}
        GROUP BY COALESCE(o.canonical_merchant, o.merchant_name), o.category
      )
      SELECT * FROM linked
      UNION ALL
      SELECT * FROM unlinked
      ORDER BY offer_count DESC, name ASC
    `;

    const result = await db.query<MerchantSummaryDto>(sql);
    return result.rows;
  }

  public async getMerchantByName(name: string): Promise<MerchantSummaryDto | null> {
    const trimmed = name.trim();
    const byEntity = await db.query<MerchantSummaryDto>(
      `SELECT
         m.id,
         m.slug,
         m.display_name AS name,
         m.logo_url,
         ${COVER_IMAGE_AGG} AS cover_image_url,
         mode() WITHIN GROUP (ORDER BY o.category) AS category,
         COUNT(DISTINCT o.id)::int AS offer_count,
         ARRAY_AGG(DISTINCT o.bank ORDER BY o.bank) AS banks,
         COALESCE(
           (
             SELECT ARRAY_AGG(a.alias ORDER BY a.alias)
             FROM merchant_aliases a
             WHERE a.merchant_id = m.id
               AND LOWER(a.alias) <> LOWER(m.display_name)
           ),
           ARRAY[]::text[]
         ) AS aliases
       FROM merchants m
       LEFT JOIN merchant_aliases al ON al.merchant_id = m.id
       INNER JOIN offers o ON o.merchant_id = m.id
       WHERE m.status IN ('ACTIVE', 'DRAFT')
         AND o.db_status = 'PUBLISHED'
         AND (o.valid_to IS NULL OR o.valid_to >= CURRENT_DATE)
         AND (
           LOWER(m.display_name) = LOWER($1)
           OR LOWER(m.slug) = LOWER($1)
           OR LOWER(al.alias) = LOWER($1)
         )
       GROUP BY m.id, m.slug, m.display_name, m.logo_url
       ORDER BY offer_count DESC
       LIMIT 1`,
      [trimmed],
    );
    if (byEntity.rows[0]) return byEntity.rows[0];

    const sql = `
      SELECT
        NULL::uuid AS id,
        NULL::text AS slug,
        COALESCE(canonical_merchant, merchant_name) AS name,
        NULL::text AS logo_url,
        (ARRAY_AGG(image_url ORDER BY updated_at DESC NULLS LAST, id ASC)
          FILTER (WHERE image_url IS NOT NULL AND TRIM(image_url) <> ''))[1] AS cover_image_url,
        category,
        COUNT(*)::int AS offer_count,
        ARRAY_AGG(DISTINCT bank ORDER BY bank) AS banks,
        ARRAY_REMOVE(ARRAY_AGG(DISTINCT merchant_name), COALESCE(canonical_merchant, merchant_name)) AS aliases
      FROM offers
      WHERE db_status = 'PUBLISHED'
        AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
        AND (
          LOWER(COALESCE(canonical_merchant, merchant_name)) = LOWER($1)
          OR LOWER(canonical_merchant) = LOWER($1)
          OR LOWER(merchant_name) = LOWER($1)
        )
      GROUP BY COALESCE(canonical_merchant, merchant_name), category
      ORDER BY offer_count DESC
      LIMIT 1
    `;

    const result = await db.query<MerchantSummaryDto>(sql, [trimmed]);
    return result.rows[0] ?? null;
  }
}
