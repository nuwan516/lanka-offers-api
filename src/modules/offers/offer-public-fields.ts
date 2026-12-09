import type { GeoLocationDto, PublicOfferSummary } from './offer.types';

export type OfferSourceType = 'BANK';
export type DiscountQualifier = 'EXACT' | 'UP_TO' | 'UNSPECIFIED';
export type LocationPrecision = 'BRANCH' | 'AREA' | 'ONLINE' | 'NATIONWIDE';

const UP_TO_PERCENT = /\bup\s*to\s+(?:rs\.?\s*)?(\d+(?:\.\d+)?)\s*%/gi;

type RawGeo = GeoLocationDto & {
  latitude?: number | string;
  longitude?: number | string;
  branchName?: string;
  formattedAddress?: string;
  originalAddress?: string;
};

function asFiniteNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

function asTrimmedString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Admin/geo pipeline stores latitude/longitude/branchName/formattedAddress.
 * Public clients expect GeoLocationDto keys (lat/lng/name/address).
 */
export function normalizeGeoLocations(raw: unknown): GeoLocationDto[] {
  if (!Array.isArray(raw)) return [];
  const out: GeoLocationDto[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const loc = item as RawGeo;
    const lat = asFiniteNumber(loc.lat ?? loc.latitude);
    const lng = asFiniteNumber(loc.lng ?? loc.longitude);
    if (lat === undefined || lng === undefined) continue;
    const name =
      asTrimmedString(loc.name) ??
      asTrimmedString(loc.branchName) ??
      asTrimmedString(loc.city) ??
      asTrimmedString(loc.district);
    const address =
      asTrimmedString(loc.address) ??
      asTrimmedString(loc.formattedAddress) ??
      asTrimmedString(loc.originalAddress);
    out.push({
      lat,
      lng,
      name,
      address,
      district: asTrimmedString(loc.district),
      city: asTrimmedString(loc.city),
      confidence: asFiniteNumber(loc.confidence),
    });
  }
  return out;
}

/** Long T&C dumps sometimes land in merchant_location — not a place label. */
export function isPollutedLocationText(value: string | null | undefined): boolean {
  if (!value) return false;
  const text = value.trim();
  // Real outlets are short; bank T&C dumps are long and self-identifying.
  if (text.length < 100) return false;
  return /terms\s*(and|&)\s*conditions|installment\s+plan|promotional\s+period|card\s+member/i.test(
    text
  );
}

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

/** Recover installment months from title/description when structured plans are empty. */
export function deriveInstallmentPlansFromText(
  ...texts: Array<string | null | undefined>
): Array<{ months: number; interestRate: number; description: string }> {
  const blob = texts.filter(Boolean).join(' ');
  if (!blob.trim()) return [];
  const zeroInterest = /\b0\s*%/.test(blob) || /\binterest[\s-]?free\b/i.test(blob);
  const months = new Set<number>();
  const patterns = [
    /\bup\s*to\s*0?(\d{1,2})\s*months?\b/gi,
    /\b0?(\d{1,2})\s*(?:&\s*|,\s*|\/\s*|and\s+)?0?(\d{1,2})?\s*months?\b/gi,
    /\b0?(\d{1,2})\s*[-\/]\s*0?(\d{1,2})\s*months?\b/gi,
  ];
  for (const re of patterns) {
    for (const match of blob.matchAll(re)) {
      for (let i = 1; i < match.length; i++) {
        const n = Number(match[i]);
        if (Number.isFinite(n) && n >= 2 && n <= 60) months.add(n);
      }
    }
  }
  return [...months]
    .sort((a, b) => a - b)
    .map((m) => ({
      months: m,
      interestRate: zeroInterest ? 0 : 0,
      description: zeroInterest
        ? `${m} months 0% installments`
        : `${m} months installments`,
    }));
}

const UNPINNABLE_SCOPES = new Set([
  'ONLINE',
  'NATIONWIDE',
  'SELECTED_OUTLETS',
  'UNRESOLVED',
]);

/** Additive public fields — bank offers only; never invent other source types. */
export function enrichPublicOffer<T extends PublicOfferSummary>(offer: T): T {
  const unpinnable =
    typeof offer.location_scope === 'string' && UNPINNABLE_SCOPES.has(offer.location_scope);
  // Critical invariant: never expose invented/stale coordinates for ONLINE,
  // NATIONWIDE, SELECTED_OUTLETS, or UNRESOLVED offers.
  const geo_locations = unpinnable ? [] : normalizeGeoLocations(offer.geo_locations);
  const pollutedLocation = isPollutedLocationText(offer.merchant_location);
  const terms =
    asTrimmedString(offer.terms) ??
    (pollutedLocation ? asTrimmedString(offer.merchant_location) : undefined) ??
    offer.terms ??
    null;
  const merchant_location = pollutedLocation ? null : offer.merchant_location;
  const existingPlans = Array.isArray(offer.installment_plans)
    ? offer.installment_plans
    : [];
  const installment_plans =
    existingPlans.length > 0
      ? existingPlans
      : deriveInstallmentPlansFromText(offer.title, offer.description);

  return {
    ...offer,
    geo_locations,
    merchant_location,
    terms,
    installment_plans,
    source_type: 'BANK',
    discount_qualifier: deriveDiscountQualifier(
      offer.discount_percentage,
      offer.title,
      offer.description
    ),
    location_precision: deriveLocationPrecision(offer.location_scope, geo_locations),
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
