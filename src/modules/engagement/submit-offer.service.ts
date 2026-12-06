import { SubmitOfferRepository } from './submit-offer.repository';
import {
  evaluateSubmitOfferPrompt,
  type PublicSubmitOfferPrompt,
} from './submit-offer.types';

const HIDDEN: PublicSubmitOfferPrompt = {
  show: false,
  title: '',
  body: '',
  ctaText: '',
  ctaUrl: '',
  cooldownDays: null,
  thresholdMetric: 'published_offer_count',
  threshold: 100000,
  currentValue: 0,
  mode: 'feedback',
  questions: [],
};

export class SubmitOfferService {
  constructor(private repository: SubmitOfferRepository = new SubmitOfferRepository()) {}

  public async getPublicPrompt(): Promise<PublicSubmitOfferPrompt> {
    const config = await this.repository.getConfig();
    if (!config) return HIDDEN;
    const published = await this.repository.countPublishedUnexpiredOffers();
    return evaluateSubmitOfferPrompt(config, published);
  }
}
