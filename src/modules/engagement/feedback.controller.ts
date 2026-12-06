import { Request, Response } from 'express';
import { FeedbackService } from './feedback.service';
import { FEEDBACK_QUESTIONS } from './feedback-questions';

export class FeedbackController {
  constructor(private service: FeedbackService = new FeedbackService()) {}

  public async submit(req: Request, res: Response): Promise<void> {
    const body = (req.body ?? {}) as {
      answers?: unknown;
      source?: string;
      locale?: string;
    };
    const result = await this.service.submit({
      answers: body.answers,
      source: typeof body.source === 'string' ? body.source : null,
      locale: typeof body.locale === 'string' ? body.locale : null,
      userAgent: typeof req.get('user-agent') === 'string' ? req.get('user-agent') : null,
    });
    res.status(201).json({ id: result.id, ok: true });
  }

  public async questions(_req: Request, res: Response): Promise<void> {
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
    res.json({ items: FEEDBACK_QUESTIONS });
  }
}
