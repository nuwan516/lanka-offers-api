import { db } from '../../infrastructure/db/db-client';
import type {
  DevicePlatform,
  PublicNotification,
  RegisterDeviceResponse,
} from './notification.types';

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  image_url: string | null;
  deep_link: string | null;
  audience_type: 'all' | 'banks' | 'categories';
  audience_values: string[];
  sent_at: Date | string | null;
  is_read: boolean | null;
}

interface DeviceRow {
  id: string;
  platform: DevicePlatform;
  topics: string[];
  locale: string | null;
  last_seen_at: Date | string;
}

function toIso(value: Date | string | null | undefined): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  return new Date(value).toISOString();
}

function mapNotification(row: NotificationRow): PublicNotification {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    imageUrl: row.image_url,
    deepLink: row.deep_link,
    audienceType: row.audience_type,
    audienceValues: row.audience_values ?? [],
    sentAt: toIso(row.sent_at),
    read: row.is_read === true,
  };
}

function topicMatchesAudience(
  topics: string[],
  audienceType: string,
  audienceValues: string[]
): boolean {
  if (audienceType === 'all') return true;
  if (topics.includes('audience_all')) return true;
  const prefix = audienceType === 'banks' ? 'bank_' : 'category_';
  return audienceValues.some((v) => topics.includes(`${prefix}${v}`));
}

export class NotificationRepository {
  public async listRecentSent(options: {
    limit: number;
    fcmToken?: string;
  }): Promise<PublicNotification[]> {
    if (options.fcmToken) {
      const device = await db.query<{ id: string; topics: string[] }>(
        `SELECT id, topics FROM device_tokens WHERE fcm_token = $1`,
        [options.fcmToken]
      );
      const deviceRow = device.rows[0];
      if (!deviceRow) {
        // Unknown token: return all-audience sent notifications as unread
        const result = await db.query<NotificationRow>(
          `SELECT id, title, body, image_url, deep_link, audience_type, audience_values,
                  sent_at, FALSE AS is_read
           FROM push_notifications
           WHERE status = 'sent'
             AND audience_type = 'all'
           ORDER BY sent_at DESC NULLS LAST
           LIMIT $1`,
          [options.limit]
        );
        return result.rows.map(mapNotification);
      }

      const result = await db.query<NotificationRow>(
        `SELECT n.id, n.title, n.body, n.image_url, n.deep_link, n.audience_type,
                n.audience_values, n.sent_at,
                (r.notification_id IS NOT NULL) AS is_read
         FROM push_notifications n
         LEFT JOIN notification_reads r
           ON r.notification_id = n.id AND r.device_token_id = $1
         WHERE n.status = 'sent'
         ORDER BY n.sent_at DESC NULLS LAST
         LIMIT $2`,
        [deviceRow.id, options.limit * 3]
      );

      return result.rows
        .filter((row) =>
          topicMatchesAudience(deviceRow.topics ?? [], row.audience_type, row.audience_values ?? [])
        )
        .slice(0, options.limit)
        .map(mapNotification);
    }

    const result = await db.query<NotificationRow>(
      `SELECT id, title, body, image_url, deep_link, audience_type, audience_values,
              sent_at, FALSE AS is_read
       FROM push_notifications
       WHERE status = 'sent'
       ORDER BY sent_at DESC NULLS LAST
       LIMIT $1`,
      [options.limit]
    );
    return result.rows.map(mapNotification);
  }

  public async registerDevice(input: {
    token: string;
    platform: DevicePlatform;
    topics: string[];
    locale: string | null;
  }): Promise<RegisterDeviceResponse> {
    const result = await db.query<DeviceRow>(
      `INSERT INTO device_tokens (fcm_token, platform, topics, locale, last_seen_at)
       VALUES ($1, $2, $3::TEXT[], $4, NOW())
       ON CONFLICT (fcm_token) DO UPDATE SET
         platform = EXCLUDED.platform,
         topics = EXCLUDED.topics,
         locale = EXCLUDED.locale,
         last_seen_at = NOW()
       RETURNING id, platform, topics, locale, last_seen_at`,
      [input.token, input.platform, input.topics, input.locale]
    );
    const row = result.rows[0];
    return {
      id: row.id,
      platform: row.platform,
      topics: row.topics,
      locale: row.locale,
      lastSeenAt: toIso(row.last_seen_at) ?? new Date().toISOString(),
    };
  }

  public async markRead(notificationId: string, fcmToken: string): Promise<boolean> {
    const device = await db.query<{ id: string }>(
      `SELECT id FROM device_tokens WHERE fcm_token = $1`,
      [fcmToken]
    );
    if (!device.rows[0]) return false;

    const notif = await db.query<{ id: string }>(
      `SELECT id FROM push_notifications WHERE id = $1 AND status = 'sent'`,
      [notificationId]
    );
    if (!notif.rows[0]) return false;

    await db.query(
      `INSERT INTO notification_reads (device_token_id, notification_id)
       VALUES ($1, $2)
       ON CONFLICT (device_token_id, notification_id) DO NOTHING`,
      [device.rows[0].id, notificationId]
    );
    return true;
  }
}
