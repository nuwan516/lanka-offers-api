import { BankMetadata, SUPPORTED_BANKS } from '../../config/constants';
import { db } from '../../infrastructure/db/db-client';

export interface BankWithStats extends Omit<BankMetadata, 'logoUrl'> {
  activeOfferCount: number;
  logoUrl?: string | null;
  /** Snake_case alias for web/mobile clients that expect `logo_url`. */
  logo_url?: string | null;
  code: string;
  name: string;
  cardTypesSupported: ('credit' | 'debit')[];
}

export class BankService {
  public async getBanks(): Promise<BankWithStats[]> {
    const countsSql = `
      SELECT bank, COUNT(*)::int AS count
      FROM offers
      WHERE db_status = 'PUBLISHED'
        AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
      GROUP BY bank
    `;

    try {
      const [countsRes, logosRes] = await Promise.all([
        db.query<{ bank: string; count: number }>(countsSql),
        db.query<{ code: string; logo_url: string | null }>(
          `SELECT code, logo_url FROM banks`,
        ).catch(() => ({ rows: [] as Array<{ code: string; logo_url: string | null }> })),
      ]);
      const countsMap = new Map(countsRes.rows.map((r) => [r.bank.toLowerCase(), r.count]));
      const logoMap = new Map(logosRes.rows.map((r) => [r.code.toLowerCase(), r.logo_url]));

      return SUPPORTED_BANKS.map((b) => {
        const raw = logoMap.get(b.code.toLowerCase()) ?? b.logoUrl ?? null;
        const logoUrl = raw && /clearbit\.com/i.test(raw) ? null : raw;
        return {
          ...b,
          logoUrl,
          logo_url: logoUrl,
          activeOfferCount: countsMap.get(b.code.toLowerCase()) ?? 0,
        };
      });
    } catch {
      // Fallback without dynamic counts if DB call fails
      return SUPPORTED_BANKS.map((b) => ({
        ...b,
        activeOfferCount: 0,
        logoUrl: b.logoUrl ?? null,
        logo_url: b.logoUrl ?? null,
      }));
    }
  }
}
