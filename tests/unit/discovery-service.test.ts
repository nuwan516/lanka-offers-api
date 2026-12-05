import { DiscoveryService } from '../../src/modules/discovery/discovery.service';
import type { OfferService } from '../../src/modules/offers/offer.service';
import type { PublicOfferSummary } from '../../src/modules/offers/offer.types';

function sampleOffer(overrides: Partial<PublicOfferSummary> = {}): PublicOfferSummary {
  return {
    id: 'e1d88a10-2b12-4293-8086-5d66faee8d61',
    unique_id: 'hnb-dining-101',
    bank: 'hnb',
    source_url: 'https://hnb.net/promotions/keells',
    title: '20% off at Keells Super',
    category: 'Dining',
    card_type: 'CREDIT',
    merchant_name: 'Keells',
    merchant_location: 'Colombo',
    canonical_merchant: 'Keells Super',
    location_scope: 'EXPLICIT_BRANCH',
    discount_percentage: '20',
    valid_from: '2026-10-01',
    valid_to: '2026-12-31',
    card_eligibility: null,
    geo_locations: [],
    geo_status: null,
    db_status: 'PUBLISHED',
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-02T12:00:00Z',
    source_type: 'BANK',
    discount_qualifier: 'EXACT',
    location_precision: 'BRANCH',
    image_url: null,
    ...overrides,
  };
}

describe('DiscoveryService Stage 1 scaffolding', () => {
  it('projects bank offers as DiscoveryItem type OFFER', async () => {
    const offerService = {
      getPublishedOffers: jest.fn().mockResolvedValue({
        items: [sampleOffer()],
        total: 1,
        limit: 50,
        offset: 0,
      }),
    } as unknown as OfferService;

    const service = new DiscoveryService(offerService);
    const feed = await service.getFeed({ limit: 50, offset: 0 });

    expect(feed.items).toHaveLength(1);
    expect(feed.items[0]).toMatchObject({
      id: 'e1d88a10-2b12-4293-8086-5d66faee8d61',
      type: 'OFFER',
      source_type: 'BANK',
      href: '/offers/e1d88a10-2b12-4293-8086-5d66faee8d61',
      discount_qualifier: 'EXACT',
      location_precision: 'BRANCH',
    });
    expect(feed.note).toMatch(/bank-only/i);
  });

  it('returns empty for future non-offer types without touching offers', async () => {
    const offerService = {
      getPublishedOffers: jest.fn(),
    } as unknown as OfferService;

    const service = new DiscoveryService(offerService);
    const feed = await service.getFeed({ type: 'EVENT' });

    expect(feed.items).toEqual([]);
    expect(feed.total).toBe(0);
    expect(offerService.getPublishedOffers).not.toHaveBeenCalled();
  });
});
