import request from 'supertest';
import { createApp } from '../../src/app/app';
import { db } from '../../src/infrastructure/db/db-client';

jest.mock('../../src/infrastructure/db/db-client', () => ({
  db: {
    checkHealth: jest.fn(),
    query: jest.fn(),
  },
}));

describe('Engagement endpoints (banners + notifications + devices)', () => {
  const app = createApp();

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('GET /api/banners/active returns active public banners', async () => {
    (db.query as jest.Mock).mockResolvedValueOnce({
      rows: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          title: 'Festive deals',
          subtitle: 'Up to 20%',
          image_url: 'https://example.com/b.jpg',
          cta_text: 'Browse',
          cta_url: 'https://lankaoffers.lk',
          placement: 'homepage-hero',
          priority: 1,
          target_audience: null,
        },
      ],
    });

    const res = await request(app).get('/api/banners/active');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items[0].title).toBe('Festive deals');
    expect(res.body.items[0].imageUrl).toBe('https://example.com/b.jpg');
    expect(res.headers['cache-control']).toMatch(/max-age=60/);
  });

  it('GET /api/banners/active rejects invalid placement', async () => {
    const res = await request(app).get('/api/banners/active?placement=nope');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_QUERY');
  });

  it('POST /api/devices/register upserts a device token', async () => {
    (db.query as jest.Mock).mockResolvedValueOnce({
      rows: [
        {
          id: '22222222-2222-4222-8222-222222222222',
          platform: 'web',
          topics: ['audience_all', 'bank_hnb'],
          locale: 'en',
          last_seen_at: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
    });

    const res = await request(app)
      .post('/api/devices/register')
      .send({
        token: 'a'.repeat(40),
        platform: 'web',
        topics: ['bank_hnb'],
        locale: 'en',
      });

    expect(res.status).toBe(200);
    expect(res.body.platform).toBe('web');
    expect(res.body.topics).toContain('audience_all');
    expect((db.query as jest.Mock).mock.calls[0][0]).toMatch(/INSERT INTO device_tokens/i);
  });

  it('GET /api/notifications returns sent notifications', async () => {
    (db.query as jest.Mock).mockResolvedValueOnce({
      rows: [
        {
          id: '33333333-3333-4333-8333-333333333333',
          title: 'New offers',
          body: 'Check dining deals',
          image_url: null,
          deep_link: '/offers',
          audience_type: 'all',
          audience_values: [],
          sent_at: new Date('2026-01-02T00:00:00.000Z'),
          is_read: false,
        },
      ],
    });

    const res = await request(app).get('/api/notifications');
    expect(res.status).toBe(200);
    expect(res.body.items[0].title).toBe('New offers');
    expect(res.body.items[0].read).toBe(false);
  });
});
