import { AppError } from '../../shared/middleware/error-handler';
import { ERROR_CODES } from '../../config/constants';
import { NotificationRepository } from './notification.repository';
import type {
  DevicePlatform,
  NotificationsListResponse,
  RegisterDeviceInput,
  RegisterDeviceResponse,
} from './notification.types';

const PLATFORMS: readonly DevicePlatform[] = ['web', 'android', 'ios'];
const DEFAULT_TOPICS = ['audience_all'];
const MAX_TOPICS = 50;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeTopics(raw: string[] | undefined): string[] {
  const source = raw && raw.length > 0 ? raw : DEFAULT_TOPICS;
  const cleaned = [
    ...new Set(
      source
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0 && t.length <= 64 && /^[a-z0-9_]+$/.test(t))
    ),
  ].slice(0, MAX_TOPICS);

  if (!cleaned.includes('audience_all')) {
    cleaned.unshift('audience_all');
  }
  return cleaned;
}

export class NotificationService {
  constructor(private repository: NotificationRepository = new NotificationRepository()) {}

  public async listNotifications(options: {
    limit?: number;
    fcmToken?: string;
  }): Promise<NotificationsListResponse> {
    const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);
    const items = await this.repository.listRecentSent({
      limit,
      fcmToken: options.fcmToken,
    });
    return { items, total: items.length };
  }

  public async registerDevice(input: RegisterDeviceInput): Promise<RegisterDeviceResponse> {
    const token = input.token?.trim();
    if (!token || token.length < 20 || token.length > 4096) {
      throw new AppError('Invalid FCM token', 400, ERROR_CODES.INVALID_QUERY);
    }
    if (!PLATFORMS.includes(input.platform)) {
      throw new AppError(
        `Invalid platform. Allowed: ${PLATFORMS.join(', ')}`,
        400,
        ERROR_CODES.INVALID_QUERY
      );
    }
    const topics = normalizeTopics(input.topics);
    const locale =
      typeof input.locale === 'string' && input.locale.trim()
        ? input.locale.trim().slice(0, 16)
        : null;

    return this.repository.registerDevice({
      token,
      platform: input.platform,
      topics,
      locale,
    });
  }

  public async markRead(notificationId: string, fcmToken: string): Promise<void> {
    if (!UUID_RE.test(notificationId)) {
      throw new AppError('Invalid notification id', 400, ERROR_CODES.INVALID_QUERY);
    }
    const token = fcmToken?.trim();
    if (!token) {
      throw new AppError('Device token is required', 400, ERROR_CODES.INVALID_QUERY);
    }
    const ok = await this.repository.markRead(notificationId, token);
    if (!ok) {
      throw new AppError('Notification or device not found', 404, ERROR_CODES.NOT_FOUND);
    }
  }
}
