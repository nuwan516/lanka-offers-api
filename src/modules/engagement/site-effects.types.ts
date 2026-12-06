/**
 * Public site-effects contract. Mirrors admin domain evaluateSiteEffect.
 * Clients only render allowlisted presets.
 */

export const SITE_EFFECT_TYPES = [
  'none',
  'snow',
  'sparkle',
  'confetti',
  'hearts',
  'lanterns',
] as const;

export type SiteEffectType = (typeof SITE_EFFECT_TYPES)[number];

export const SITE_EFFECT_INTENSITIES = ['low', 'medium', 'high'] as const;
export type SiteEffectIntensity = (typeof SITE_EFFECT_INTENSITIES)[number];

export const SITE_EFFECT_SCOPES = ['homepage', 'sitewide'] as const;
export type SiteEffectScope = (typeof SITE_EFFECT_SCOPES)[number];

export interface SiteEffectsConfig {
  enabled: boolean;
  effectType: SiteEffectType;
  intensity: SiteEffectIntensity;
  scope: SiteEffectScope;
  label: string | null;
  activeFrom: string | null;
  activeTo: string | null;
}

export interface PublicSiteEffect {
  show: boolean;
  effectType: SiteEffectType;
  intensity: SiteEffectIntensity;
  scope: SiteEffectScope;
  label: string | null;
}

export function evaluateSiteEffect(
  config: SiteEffectsConfig,
  now: Date = new Date()
): PublicSiteEffect {
  const inWindow =
    (config.activeFrom == null || new Date(config.activeFrom) <= now) &&
    (config.activeTo == null || new Date(config.activeTo) >= now);
  const show = config.enabled && config.effectType !== 'none' && inWindow;

  return {
    show,
    effectType: show ? config.effectType : 'none',
    intensity: config.intensity,
    scope: config.scope,
    label: config.label,
  };
}
