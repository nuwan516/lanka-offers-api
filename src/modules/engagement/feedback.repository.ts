import { db } from '../../infrastructure/db/db-client';

export interface FeedbackInsert {
  answers: Record<string, string>;
  source?: string | null;
  locale?: string | null;
  userAgent?: string | null;
}

export class FeedbackRepository {
  public async insert(input: FeedbackInsert): Promise<{ id: string }> {
    const result = await db.query<{ id: string }>(
      `INSERT INTO consumer_feedback_responses (answers, source, locale, user_agent)
       VALUES ($1::jsonb, $2, $3, $4)
       RETURNING id`,
      [
        JSON.stringify(input.answers),
        input.source?.slice(0, 40) ?? null,
        input.locale?.slice(0, 16) ?? null,
        input.userAgent?.slice(0, 400) ?? null,
      ],
    );
    return result.rows[0];
  }
}
