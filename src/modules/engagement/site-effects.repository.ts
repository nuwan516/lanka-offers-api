import { db } from '../../infrastructure/db/db-client';
import type {
  SiteEffectIntensity,
  SiteEffectScope,
  SiteEffectType,
  SiteEffectsConfig,
} from './site-effects.types';

interface SiteEffectsRow {
  enabled: boolean;
  effect_type: string;
  intensity: string;
  scope: string;
  label: string | null;
  active_from: Date | string | null;
  active_to: Date | string | null;
}

function toIso(value: Date | string | null): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export class SiteEffectsRepository {
  public async getConfig(): Promise<SiteEffectsConfig | null> {
    const result = await db.query<SiteEffectsRow>(
      `SELECT enabled, effect_type, intensity, scope, label, active_from, active_to
       FROM site_effects_config
       WHERE id = 'default'`
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      enabled: row.enabled,
      effectType: row.effect_type as SiteEffectType,
      intensity: row.intensity as SiteEffectIntensity,
      scope: row.scope as SiteEffectScope,
      label: row.label,
      activeFrom: toIso(row.active_from),
      activeTo: toIso(row.active_to),
    };
  }
}
