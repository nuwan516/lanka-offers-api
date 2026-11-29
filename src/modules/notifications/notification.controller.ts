import { Request, Response } from 'express';
import { NotificationService } from './notification.service';
import type { DevicePlatform, RegisterDeviceInput } from './notification.types';

function extractDeviceToken(req: Request): string | undefined {
  const header = req.header('x-device-token');
  if (header && header.trim()) return header.trim();
  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return undefined;
}

export class NotificationController {
  constructor(private service: NotificationService = new NotificationService()) {}

  public async list(req: Request, res: Response): Promise<void> {
    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : undefined;
    const result = await this.service.listNotifications({
      limit: Number.isFinite(limit) ? limit : undefined,
      fcmToken: extractDeviceToken(req),
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  }

  public async markRead(req: Request, res: Response): Promise<void> {
    const fcmToken =
      extractDeviceToken(req) ??
      (typeof req.body?.token === 'string' ? req.body.token.trim() : undefined);
    await this.service.markRead(req.params.id, fcmToken ?? '');
    res.status(204).send();
  }

  public async registerDevice(req: Request, res: Response): Promise<void> {
    const body = req.body as Partial<RegisterDeviceInput>;
    const result = await this.service.registerDevice({
      token: String(body.token ?? ''),
      platform: body.platform as DevicePlatform,
      topics: Array.isArray(body.topics) ? body.topics.map(String) : undefined,
      locale: body.locale == null ? null : String(body.locale),
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(result);
  }
}
