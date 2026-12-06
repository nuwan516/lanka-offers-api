import { SiteEffectsRepository } from './site-effects.repository';
import { evaluateSiteEffect, type PublicSiteEffect } from './site-effects.types';

const HIDDEN: PublicSiteEffect = {
  show: false,
  effectType: 'none',
  intensity: 'medium',
  scope: 'homepage',
  label: null,
};

export class SiteEffectsService {
  constructor(private repository: SiteEffectsRepository = new SiteEffectsRepository()) {}

  public async getPublicEffect(): Promise<PublicSiteEffect> {
    const config = await this.repository.getConfig();
    if (!config) return HIDDEN;
    return evaluateSiteEffect(config);
  }
}
