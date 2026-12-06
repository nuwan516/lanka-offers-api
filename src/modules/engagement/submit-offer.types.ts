import { FEEDBACK_QUESTIONS, type FeedbackQuestion } from './feedback-questions';

export type SubmitOfferThresholdMetric = 'published_offer_count' | 'manual_traction_score';

export interface SubmitOfferPromptConfig {
  enabled: boolean;
  threshold: number;
  thresholdMetric: SubmitOfferThresholdMetric;
  manualTractionScore: number;
  title: string;
  body: string;
  ctaText: string;
  ctaUrl: string;
  cooldownDays: number | null;
}

/** Public payload for web/mobile — fail soft when show is false. */
export interface PublicSubmitOfferPrompt {
  show: boolean;
  title: string;
  body: string;
  ctaText: string;
  ctaUrl: string;
  cooldownDays: number | null;
  thresholdMetric: SubmitOfferThresholdMetric;
  threshold: number;
  currentValue: number;
  /** Always in-app feedback questions (not Play Store). */
  mode: 'feedback';
  questions: FeedbackQuestion[];
}

export function evaluateSubmitOfferPrompt(
  config: SubmitOfferPromptConfig,
  publishedOfferCount: number
): PublicSubmitOfferPrompt {
  const currentValue =
    config.thresholdMetric === 'manual_traction_score'
      ? config.manualTractionScore
      : publishedOfferCount;
  const show = config.enabled && currentValue >= config.threshold;
  return {
    show,
    title: config.title,
    body: config.body,
    ctaText: config.ctaText,
    // Never surface Play Store / external vote URLs — feedback is in-app.
    ctaUrl: '',
    cooldownDays: config.cooldownDays,
    thresholdMetric: config.thresholdMetric,
    threshold: config.threshold,
    currentValue,
    mode: 'feedback',
    questions: FEEDBACK_QUESTIONS,
  };
}
