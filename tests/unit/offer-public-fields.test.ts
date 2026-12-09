import {
  assertBankOnlyOffer,
  deriveDiscountQualifier,
  deriveLocationPrecision,
  enrichPublicOffer,
  isPollutedLocationText,
  normalizeGeoLocations,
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

  it('normalizes admin geo keys to public lat/lng/name/address', () => {
    const geos = normalizeGeoLocations([
      {
        latitude: 6.891,
        longitude: 79.902,
        branchName: 'Suriyage Bike Shop',
        formattedAddress: 'No. 555, Kotte Road, Pitakotte',
      },
    ]);
    expect(geos).toEqual([
      {
        lat: 6.891,
        lng: 79.902,
        name: 'Suriyage Bike Shop',
        address: 'No. 555, Kotte Road, Pitakotte',
        district: undefined,
        city: undefined,
        confidence: undefined,
      },
    ]);
  });

  it('moves polluted merchant_location into terms and marks BRANCH from admin geos', () => {
    const enriched = enrichPublicOffer(
      baseOffer({
        location_scope: 'EXPLICIT_BRANCH',
        merchant_location:
          'Sri Jayawardenepura Kotte HNB INSTALLMENT PROMOTION TERMS AND CONDITIONS: The card member may perform purchases and convert to installment plan within 5 calendar days.',
        terms: null,
        geo_locations: [
          {
            // @ts-expect-error admin-shaped payload
            latitude: 6.891,
            longitude: 79.902,
            branchName: 'Suriyage Bike Shop',
            formattedAddress: 'No. 555, Kotte Road, Pitakotte',
          },
        ] as PublicOfferSummary['geo_locations'],
      })
    );
    expect(isPollutedLocationText(enriched.merchant_location)).toBe(false);
    expect(enriched.merchant_location).toBeNull();
    expect(enriched.terms).toMatch(/TERMS AND CONDITIONS/i);
    expect(enriched.geo_locations[0]?.address).toMatch(/Kotte Road/i);
    expect(enriched.location_precision).toBe('BRANCH');
  });

  it('derives installment plans from title/description when plans are empty', () => {
    const enriched = enrichPublicOffer(
      baseOffer({
        title: 'Up to 06 months 0% installments at Suriyage Bike Shop',
        description: '0% + 03 ,06 months installment plans for transactions above Rs.10,000',
        installment_plans: [],
      })
    );
    expect(enriched.installment_plans?.map((p) => p.months).sort()).toEqual([3, 6]);
    expect(enriched.installment_plans?.[0]?.description).toMatch(/0%/);
  });

  it('strips stale geo_locations for UNRESOLVED, ONLINE, NATIONWIDE, and SELECTED_OUTLETS', () => {
    for (const scope of ['UNRESOLVED', 'ONLINE', 'NATIONWIDE', 'SELECTED_OUTLETS']) {
      const enriched = enrichPublicOffer(
        baseOffer({
          location_scope: scope,
          geo_locations: [
            {
              // @ts-expect-error admin-shaped payload
              latitude: 6.8699,
              longitude: 79.8768,
              branchName: 'Kiddoz.lk',
              formattedAddress: '106/4 Dutugemunu St, Dehiwala-Mount Lavinia',
            },
          ] as PublicOfferSummary['geo_locations'],
        })
      );
      expect(enriched.geo_locations).toEqual([]);
      expect(enriched.location_precision).not.toBe('BRANCH');
    }
  });
});
