import {
  assertBankOnlyOffer,
  deriveDiscountQualifier,
  deriveLocationPrecision,
  enrichPublicOffer,
} from '../../src/modules/offers/offer-public-fields';
import type { PublicOfferSummary } from '../../src/modules/offers/offer.types';

function baseOffer(overrides: Partial<PublicOfferSummary> = {}): PublicOfferSummary {
  return {
    id: 'e1d88a10-2b12-4293-8086-5d66faee8d61',
    unique_id: 'hnb-dining-101',
    bank: 'hnb',
    source_url: 'https://hnb.net/promotions/keells',
    title: '20% off at Keells Super',
    category: 'dining',
    card_type: 'CREDIT',
    merchant_name: 'Keells',
    merchant_location: 'Colombo',
    canonical_merchant: 'Keells Super',
    location_scope: 'NATIONWIDE',
    discount_percentage: '20',
    valid_from: '2026-10-01',
    valid_to: '2026-12-31',
    card_eligibility: null,
    geo_locations: [],
    geo_status: null,
    db_status: 'PUBLISHED',
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-02T12:00:00Z',
    ...overrides,
  };
}

describe('offer public additive fields', () => {
  it('always stamps source_type BANK', () => {
    const enriched = enrichPublicOffer(baseOffer());
    expect(enriched.source_type).toBe('BANK');
  });

  it('derives UP_TO only when wording matches the discount percent', () => {
    expect(
      deriveDiscountQualifier('50', 'Up to 50% off dining', null)
    ).toBe('UP_TO');
    expect(
      deriveDiscountQualifier('20', 'Up to 12 months 0% installment', null)
    ).toBe('EXACT');
  });

  it('maps location precision without inventing BRANCH for ONLINE', () => {
    expect(deriveLocationPrecision('ONLINE', [{ lat: 6.9, lng: 79.8, name: 'Colombo' }])).toBe(
      'ONLINE'
    );
    expect(deriveLocationPrecision('NATIONWIDE', [])).toBe('NATIONWIDE');
    expect(
      deriveLocationPrecision('EXPLICIT_BRANCH', [
        { lat: 6.9, lng: 79.8, name: '12 Galle Road, Colombo' },
      ])
    ).toBe('BRANCH');
    expect(
      deriveLocationPrecision('DISTRICT_REGION', [{ lat: 6.9, lng: 79.8, name: 'Colombo' }])
    ).toBe('AREA');
  });

  it('rejects non-bank source_type and missing bank', () => {
    expect(() => assertBankOnlyOffer(baseOffer({ bank: '' }))).toThrow(/missing bank/i);
    expect(() =>
      assertBankOnlyOffer({
        ...enrichPublicOffer(baseOffer()),
        source_type: 'MERCHANT' as 'BANK',
      })
    ).toThrow(/source_type must be BANK/i);
  });
});
