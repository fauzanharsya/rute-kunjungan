const COORDINATE_ONLY_ADDRESS_PATTERN =
  /^\s*[+-]?\d{1,3}(?:\.\d+)?\s*°?\s*[, ]\s*[+-]?\d{1,3}(?:\.\d+)?\s*°?\s*$/;

export function isCoordinateOnlyAddress(
  value: string | null | undefined,
): boolean {
  if (value === null || value === undefined) return true;
  const trimmed = value.trim();
  if (trimmed.length === 0) return true;
  return COORDINATE_ONLY_ADDRESS_PATTERN.test(trimmed);
}

export function formatCoordinateFallbackAddress(
  latitude: number,
  longitude: number,
): string {
  return `${latitude}, ${longitude}`;
}

export interface AddressDisplayInput {
  savedAddress: string | null | undefined;
  resolvedAddress: string | null | undefined;
  latitude: number;
  longitude: number;
}

export function resolveAddressDisplay({
  savedAddress,
  resolvedAddress,
  latitude,
  longitude,
}: AddressDisplayInput): string {
  const resolved = resolvedAddress?.trim();
  if (resolved) return resolved;
  const saved = savedAddress?.trim();
  if (saved && !isCoordinateOnlyAddress(saved)) return saved;
  return saved || formatCoordinateFallbackAddress(latitude, longitude);
}

export function reverseRequestKey(
  latitude: number,
  longitude: number,
): string {
  return `${latitude},${longitude}`;
}

export interface ReverseSuggestionResult {
  key: string;
  address: string | null;
}

export interface ReverseSuggestionInput {
  fieldAddress: string;
  hasLocation: boolean;
  requestKey: string | null;
  result: ReverseSuggestionResult | null;
}

export interface ReverseSuggestionState {
  shouldResolve: boolean;
  suggestion: string | null;
  resolving: boolean;
}

export function computeReverseSuggestionState({
  fieldAddress,
  hasLocation,
  requestKey,
  result,
}: ReverseSuggestionInput): ReverseSuggestionState {
  const shouldResolve =
    hasLocation &&
    fieldAddress.trim().length > 0 &&
    isCoordinateOnlyAddress(fieldAddress);
  const fresh =
    shouldResolve &&
    requestKey !== null &&
    result !== null &&
    result.key === requestKey;
  return {
    shouldResolve,
    suggestion: fresh && result ? result.address : null,
    resolving: shouldResolve && !fresh,
  };
}
