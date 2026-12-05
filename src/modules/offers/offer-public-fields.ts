import type { GeoLocationDto, PublicOfferSummary } from './offer.types';

export type OfferSourceType = 'BANK';
export type DiscountQualifier = 'EXACT' | 'UP_TO' | 'UNSPECIFIED';
export type LocationPrecision = 'BRANCH' | 'AREA' | 'ONLINE' | 'NATIONWIDE';

const UP_TO_PERCENT = /\bup\s*to\s+(?:rs\.?\s*)?(\d+(?:\.\d+)?)\s*%/gi;

function parseDiscountNumber(value?: string | null): number | null {
  if (!value) return null;
  const num = parseFloat(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Prefer bank wording over guessing. "Up to 12 months 0%" must not flip a
 * plain percent into UP_TO unless the percent matches this offer's discount.
 */
export function deriveDiscountQualifier(
  discountPercentage: string | null | undefined,
  title: string | null | undefined,
  description: string | null | undefined
): DiscountQualifier {
  const target = Math.round(parseDiscountNumber(discountPercentage) ?? -1);
  if (target < 0) return 'UNSPECIFIED';
  const text = `${title ?? ''} ${description ?? ''}`;
  const isUpTo = Array.from(text.matchAll(UP_TO_PERCENT)).some(
    (m) => Math.round(parseFloat(m[1])) === target
  );
  return isUpTo ? 'UP_TO' : 'EXACT';
}

function isAreaLevelLocation(loc: GeoLocationDto): boolean {
  const raw = (loc.address || loc.name || '').trim();
  if (!raw) return true;
  const place = raw.replace(/,?\s*sri\s*lanka\s*$/i, '').trim();
  if (!place) return true;
  return !/\d/.test(place) && !place.includes(',') && place.split(/\s+/).length <= 2;
}

function hasConfirmedBranchCoords(
  scope: string | null | undefined,
  geos: GeoLocationDto[] | null | undefined
): boolean {
  if (!scope) {
    // fall through to geo inspection
  } else if (scope === 'ONLINE' || scope === 'NATIONWIDE' || scope === 'SELECTED_OUTLETS' || scope === 'UNRESOLVED') {
    return false;
  }
  const valid = (geos ?? []).filter(
    (loc) => typeof loc.lat === 'number' && typeof loc.lng === 'number' && !Number.isNaN(loc.lat) && !Number.isNaN(loc.lng)
  );
  return valid.some((loc) => !isAreaLevelLocation(loc));
}

/**
 * Coarse precision for clients. Never invent BRANCH for ONLINE/NATIONWIDE.
 */
export function deriveLocationPrecision(
  locationScope: string | null | undefined,
  geoLocations: GeoLocationDto[] | null | undefined
): LocationPrecision {
  if (locationScope === 'ONLINE') return 'ONLINE';
  if (locationScope === 'NATIONWIDE') return 'NATIONWIDE';
  if (locationScope === 'EXPLICIT_BRANCH' || locationScope === 'MULTIPLE_BRANCHES') {
    return hasConfirmedBranchCoords(locationScope, geoLocations) ? 'BRANCH' : 'AREA';
  }
  if (hasConfirmedBranchCoords(locationScope, geoLocations)) return 'BRANCH';
  return 'AREA';
}

/** Additive public fields — bank offers only; never invent other source types. */
export function enrichPublicOffer<T extends PublicOfferSummary>(offer: T): T {
  return {
    ...offer,
    source_type: 'BANK',
    discount_qualifier: deriveDiscountQualifier(
      offer.discount_percentage,
      offer.title,
      offer.description
    ),
    location_precision: deriveLocationPrecision(offer.location_scope, offer.geo_locations),
  };
}

export function enrichPublicOffers<T extends PublicOfferSummary>(
  items: T[]
): T[] {
  return items.map((item) => enrichPublicOffer(item));
}

/** Runtime guard for contract tests / handlers. */
export function assertBankOnlyOffer(offer: PublicOfferSummary): void {
  if (!offer.bank || typeof offer.bank !== 'string' || !offer.bank.trim()) {
    throw new Error('Public offer missing bank');
  }
  if (offer.source_type != null && offer.source_type !== 'BANK') {
    throw new Error(`Public offer source_type must be BANK, got ${String(offer.source_type)}`);
  }
  if (!offer.unique_id || typeof offer.unique_id !== 'string') {
    throw new Error('Public offer missing unique_id');
  }
}
