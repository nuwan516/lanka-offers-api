import { db } from '../../infrastructure/db/db-client';
import type { SubmitOfferPromptConfig, SubmitOfferThresholdMetric } from './submit-offer.types';

interface PromptRow {
  enabled: boolean;
  threshold: number;
  threshold_metric: SubmitOfferThresholdMetric;
  manual_traction_score: number;
  title: string;
  body: string;
  cta_text: string;
  cta_url: string;
  cooldown_days: number | null;
}

export class SubmitOfferRepository {
  public async getConfig(): Promise<SubmitOfferPromptConfig | null> {
    const result = await db.query<PromptRow>(
      `SELECT enabled, threshold, threshold_metric, manual_traction_score,
              title, body, cta_text, cta_url, cooldown_days
       FROM submit_offer_prompt_config
       WHERE id = 'default'`
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      enabled: row.enabled,
      threshold: row.threshold,
      thresholdMetric: row.threshold_metric,
      manualTractionScore: row.manual_traction_score,
      title: row.title,
      body: row.body,
      ctaText: row.cta_text,
      ctaUrl: row.cta_url,
      cooldownDays: row.cooldown_days,
    };
  }

  public async countPublishedUnexpiredOffers(): Promise<number> {
    const result = await db.query<{ count: string }>(
      `SELECT COUNT(*)::TEXT AS count
       FROM offers
       WHERE db_status = 'PUBLISHED'
         AND (valid_to IS NULL OR valid_to >= (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Colombo')::date)`
    );
    return parseInt(result.rows[0]?.count ?? '0', 10);
  }
}
