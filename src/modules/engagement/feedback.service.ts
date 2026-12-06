import { AppError } from '../../shared/middleware/error-handler';
import { ERROR_CODES } from '../../config/constants';
import { FEEDBACK_QUESTIONS } from './feedback-questions';
import { FeedbackRepository } from './feedback.repository';

export class FeedbackService {
  constructor(private repository: FeedbackRepository = new FeedbackRepository()) {}

  public validateAndNormalize(raw: unknown): Record<string, string> {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new AppError('answers object is required', 400, ERROR_CODES.INVALID_QUERY);
    }
    const input = raw as Record<string, unknown>;
    const answers: Record<string, string> = {};

    for (const q of FEEDBACK_QUESTIONS) {
      const value = input[q.id];
      if (value == null || value === '') {
        if (q.required) {
          throw new AppError(`Missing answer for ${q.id}`, 400, ERROR_CODES.INVALID_QUERY);
        }
        continue;
      }
      if (typeof value !== 'string') {
        throw new AppError(`Invalid answer for ${q.id}`, 400, ERROR_CODES.INVALID_QUERY);
      }
      const trimmed = value.trim();
      if (q.type === 'single') {
        const allowed = new Set((q.options ?? []).map((o) => o.id));
        if (!allowed.has(trimmed)) {
          throw new AppError(`Invalid option for ${q.id}`, 400, ERROR_CODES.INVALID_QUERY);
        }
        answers[q.id] = trimmed;
      } else {
        const max = q.maxLength ?? 500;
        if (trimmed.length > max) {
          throw new AppError(`Answer too long for ${q.id}`, 400, ERROR_CODES.INVALID_QUERY);
        }
        if (trimmed) answers[q.id] = trimmed;
      }
    }

    return answers;
  }

  public async submit(input: {
    answers: unknown;
    source?: string | null;
    locale?: string | null;
    userAgent?: string | null;
  }): Promise<{ id: string }> {
    const answers = this.validateAndNormalize(input.answers);
    return this.repository.insert({
      answers,
      source: input.source,
      locale: input.locale,
      userAgent: input.userAgent,
    });
  }
}
