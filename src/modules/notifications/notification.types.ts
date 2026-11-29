export type NotificationAudienceType = 'all' | 'banks' | 'categories';

export interface PublicNotification {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  deepLink: string | null;
  audienceType: NotificationAudienceType;
  audienceValues: string[];
  sentAt: string | null;
  read: boolean;
}

export interface NotificationsListResponse {
  items: PublicNotification[];
  total: number;
}

export type DevicePlatform = 'web' | 'android' | 'ios';

export interface RegisterDeviceInput {
  token: string;
  platform: DevicePlatform;
  topics?: string[];
  locale?: string | null;
}

export interface RegisterDeviceResponse {
  id: string;
  platform: DevicePlatform;
  topics: string[];
  locale: string | null;
  lastSeenAt: string;
}
