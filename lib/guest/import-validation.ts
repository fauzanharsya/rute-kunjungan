import type {
  GoogleMapsHandoffSegment,
  LocationPoint,
  RouteGeometry,
} from "@/types/domain";

const MAX_PAYLOAD_BYTES = 2_000_000;
const MAX_CUSTOMERS = 500;
const MAX_ADDRESSES = 200;
const MAX_HISTORY = 200;
const MAX_STOPS = 502;
const MAX_GEOMETRY_POINTS = 50_000;
const SOURCE_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export interface CanonicalGuestCustomer {
  sourceId: string;
  name: string;
  address: string;
  phone: string | null;
  notes: string | null;
  latitude: number;
  longitude: number;
  createdAt: string;
  updatedAt: string;
}

export interface CanonicalGuestAddress {
  sourceId: string;
  label: string;
  category: string | null;
  address: string;
  latitude: number;
  longitude: number;
  createdAt: string;
  updatedAt: string;
}

export interface CanonicalGuestSettings {
  fuelConsumptionKmPerLiter: number;
  fuelPricePerLiter: number;
  fuelType: string | null;
  updatedAt: string;
}

export interface CanonicalGuestStop {
  sourceId: string;
  orderIndex: number;
  stopType: "start" | "customer" | "end";
  customerSourceId: string | null;
  nameSnapshot: string;
  addressSnapshot: string;
  latitude: number;
  longitude: number;
  segmentDistanceMeters: number | null;
  segmentDurationSeconds: number | null;
}

export interface CanonicalGuestHistory {
  sourceId: string;
  orderedStops: CanonicalGuestStop[];
  estimate: {
    totalDistanceMeters: number;
    totalDurationSeconds: number;
    estimatedFuelLiters: number;
    estimatedFuelCost: number;
  };
  routeGeometry: RouteGeometry | null;
  googleMapsSegments: GoogleMapsHandoffSegment[];
  createdAt: string;
}

export interface CanonicalGuestImport {
  version: number;
  guestId: string;
  customers: CanonicalGuestCustomer[];
  savedAddresses: CanonicalGuestAddress[];
  vehicleFuelSettings: CanonicalGuestSettings;
  history: CanonicalGuestHistory[];
}

export interface GuestImportValidationResult {
  success: boolean;
  data?: CanonicalGuestImport;
  errors: Array<{ field: string; message: string }>;
}

class ValidationFailure extends Error {
  constructor(
    public readonly field: string,
    message: string,
  ) {
    super(message);
    this.name = "ValidationFailure";
  }
}

function record(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ValidationFailure(field, "Harus berupa objek.");
  }
  return value as Record<string, unknown>;
}

function array(value: unknown, field: string, maximum: number): unknown[] {
  if (!Array.isArray(value)) {
    throw new ValidationFailure(field, "Harus berupa array.");
  }
  if (value.length > maximum) {
    throw new ValidationFailure(field, `Maksimal ${maximum} item.`);
  }
  return value;
}

function text(
  value: unknown,
  field: string,
  maximum: number,
  nullable = false,
): string | null {
  if (nullable && (value === null || value === undefined)) return null;
  if (typeof value !== "string") {
    throw new ValidationFailure(field, "Harus berupa teks.");
  }
  const normalized = value.trim();
  if (nullable && normalized.length === 0) return null;
  if (normalized.length === 0 || normalized.length > maximum) {
    throw new ValidationFailure(field, `Panjang harus 1-${maximum} karakter.`);
  }
  return normalized;
}

function sourceId(value: unknown, field: string): string {
  const normalized = text(value, field, 128);
  if (!normalized || !SOURCE_ID_PATTERN.test(normalized)) {
    throw new ValidationFailure(field, "ID sumber tidak valid.");
  }
  return normalized;
}

function finiteNumber(
  value: unknown,
  field: string,
  minimum: number,
  maximum: number,
): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < minimum ||
    value > maximum
  ) {
    throw new ValidationFailure(field, "Angka berada di luar rentang yang diizinkan.");
  }
  return value;
}

function optionalNumber(
  value: unknown,
  field: string,
  maximum: number,
): number | null {
  if (value === null || value === undefined) return null;
  return finiteNumber(value, field, 0, maximum);
}

function timestamp(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length > 40) {
    throw new ValidationFailure(field, "Timestamp tidak valid.");
  }
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) {
    throw new ValidationFailure(field, "Timestamp tidak valid.");
  }
  const year = new Date(milliseconds).getUTCFullYear();
  if (year < 2000 || year > 2100) {
    throw new ValidationFailure(field, "Timestamp berada di luar rentang.");
  }
  return new Date(milliseconds).toISOString();
}

function coordinate(value: unknown, field: string, latitude: boolean): number {
  return finiteNumber(value, field, latitude ? -90 : -180, latitude ? 90 : 180);
}

function locationPoint(value: unknown, field: string): LocationPoint {
  const input = record(value, field);
  const source = input.source;
  if (
    source !== "gps" &&
    source !== "map" &&
    source !== "search" &&
    source !== "saved_address" &&
    source !== "customer" &&
    source !== "manual"
  ) {
    throw new ValidationFailure(`${field}.source`, "Sumber lokasi tidak valid.");
  }
  return {
    label: text(input.label, `${field}.label`, 120) ?? "",
    address: text(input.address, `${field}.address`, 500) ?? "",
    latitude: coordinate(input.latitude, `${field}.latitude`, true),
    longitude: coordinate(input.longitude, `${field}.longitude`, false),
    source,
  };
}

function geometry(value: unknown, field: string): RouteGeometry | null {
  if (value === null || value === undefined) return null;
  const input = record(value, field);
  if (input.type !== "LineString") {
    throw new ValidationFailure(`${field}.type`, "Tipe geometri tidak valid.");
  }
  const points = array(input.coordinates, `${field}.coordinates`, MAX_GEOMETRY_POINTS);
  if (points.length < 2) {
    throw new ValidationFailure(`${field}.coordinates`, "Geometri minimal memiliki dua titik.");
  }
  return {
    type: "LineString",
    coordinates: points.map((point, index) => {
      if (!Array.isArray(point) || point.length !== 2) {
        throw new ValidationFailure(
          `${field}.coordinates.${index}`,
          "Koordinat geometri tidak valid.",
        );
      }
      return [
        coordinate(point[0], `${field}.coordinates.${index}.0`, false),
        coordinate(point[1], `${field}.coordinates.${index}.1`, true),
      ];
    }),
  };
}

function googleMapsSegment(
  value: unknown,
  field: string,
): GoogleMapsHandoffSegment {
  const input = record(value, field);
  const index = finiteNumber(input.index, `${field}.index`, 0, 10_000);
  if (!Number.isInteger(index)) {
    throw new ValidationFailure(`${field}.index`, "Index harus berupa bilangan bulat.");
  }
  const rawUrl = text(input.url, `${field}.url`, 4_096) ?? "";
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new ValidationFailure(`${field}.url`, "URL Google Maps tidak valid.");
  }
  if (parsedUrl.protocol !== "https:") {
    throw new ValidationFailure(`${field}.url`, "URL Google Maps harus menggunakan HTTPS.");
  }
  if (
    parsedUrl.hostname !== "google.com" &&
    !parsedUrl.hostname.endsWith(".google.com")
  ) {
    throw new ValidationFailure(`${field}.url`, "Host Google Maps tidak valid.");
  }
  return {
    index,
    label: text(input.label, `${field}.label`, 200) ?? "",
    origin: locationPoint(input.origin, `${field}.origin`),
    destination: locationPoint(input.destination, `${field}.destination`),
    waypoints: array(input.waypoints, `${field}.waypoints`, 23).map(
      (waypoint, waypointIndex) =>
        locationPoint(waypoint, `${field}.waypoints.${waypointIndex}`),
    ),
    url: parsedUrl.toString(),
  };
}

function customer(value: unknown, field: string): CanonicalGuestCustomer {
  const input = record(value, field);
  return {
    sourceId: sourceId(input.id, `${field}.id`),
    name: text(input.name, `${field}.name`, 120) ?? "",
    address: text(input.address, `${field}.address`, 500) ?? "",
    phone: text(input.phone, `${field}.phone`, 50, true),
    notes: text(input.notes, `${field}.notes`, 1_000, true),
    latitude: coordinate(input.latitude, `${field}.latitude`, true),
    longitude: coordinate(input.longitude, `${field}.longitude`, false),
    createdAt: timestamp(input.createdAt, `${field}.createdAt`),
    updatedAt: timestamp(input.updatedAt, `${field}.updatedAt`),
  };
}

function savedAddress(value: unknown, field: string): CanonicalGuestAddress {
  const input = record(value, field);
  return {
    sourceId: sourceId(input.id, `${field}.id`),
    label: text(input.label, `${field}.label`, 120) ?? "",
    category: text(input.category, `${field}.category`, 50, true),
    address: text(input.address, `${field}.address`, 500) ?? "",
    latitude: coordinate(input.latitude, `${field}.latitude`, true),
    longitude: coordinate(input.longitude, `${field}.longitude`, false),
    createdAt: timestamp(input.createdAt, `${field}.createdAt`),
    updatedAt: timestamp(input.updatedAt, `${field}.updatedAt`),
  };
}

function settings(value: unknown, field: string): CanonicalGuestSettings {
  const input = record(value, field);
  return {
    fuelConsumptionKmPerLiter: finiteNumber(
      input.fuelConsumptionKmPerLiter,
      `${field}.fuelConsumptionKmPerLiter`,
      0.01,
      9_999.99,
    ),
    fuelPricePerLiter: finiteNumber(
      input.fuelPricePerLiter,
      `${field}.fuelPricePerLiter`,
      0,
      9_999_999_999.99,
    ),
    fuelType: text(input.fuelType, `${field}.fuelType`, 50, true),
    updatedAt: timestamp(input.updatedAt, `${field}.updatedAt`),
  };
}

function stop(value: unknown, field: string): CanonicalGuestStop {
  const input = record(value, field);
  if (
    input.stopType !== "start" &&
    input.stopType !== "customer" &&
    input.stopType !== "end"
  ) {
    throw new ValidationFailure(`${field}.stopType`, "Jenis titik tidak valid.");
  }
  const orderIndex = finiteNumber(input.orderIndex, `${field}.orderIndex`, 0, MAX_STOPS);
  if (!Number.isInteger(orderIndex)) {
    throw new ValidationFailure(`${field}.orderIndex`, "Urutan harus berupa bilangan bulat.");
  }
  return {
    sourceId: sourceId(input.id, `${field}.id`),
    orderIndex,
    stopType: input.stopType,
    customerSourceId:
      input.customerId === null || input.customerId === undefined
        ? null
        : sourceId(input.customerId, `${field}.customerId`),
    nameSnapshot: text(input.nameSnapshot, `${field}.nameSnapshot`, 120) ?? "",
    addressSnapshot:
      text(input.addressSnapshot, `${field}.addressSnapshot`, 500) ?? "",
    latitude: coordinate(input.latitude, `${field}.latitude`, true),
    longitude: coordinate(input.longitude, `${field}.longitude`, false),
    segmentDistanceMeters: optionalNumber(
      input.segmentDistanceMeters,
      `${field}.segmentDistanceMeters`,
      9_999_999_999.99,
    ),
    segmentDurationSeconds: optionalNumber(
      input.segmentDurationSeconds,
      `${field}.segmentDurationSeconds`,
      9_999_999_999.99,
    ),
  };
}

function history(value: unknown, field: string): CanonicalGuestHistory {
  const input = record(value, field);
  const orderedStops = array(
    input.orderedStops,
    `${field}.orderedStops`,
    MAX_STOPS,
  )
    .map((entry, index) => stop(entry, `${field}.orderedStops.${index}`))
    .sort((left, right) => left.orderIndex - right.orderIndex);
  if (
    orderedStops.length < 2 ||
    orderedStops[0]?.stopType !== "start" ||
    orderedStops.at(-1)?.stopType !== "end" ||
    orderedStops.some((entry, index) => entry.orderIndex !== index)
  ) {
    throw new ValidationFailure(
      `${field}.orderedStops`,
      "Titik harus berurutan serta memiliki awal dan akhir.",
    );
  }
  const stopIds = new Set(orderedStops.map((entry) => entry.sourceId));
  if (stopIds.size !== orderedStops.length) {
    throw new ValidationFailure(`${field}.orderedStops`, "ID titik harus unik.");
  }
  if (
    orderedStops.some(
      (entry) => entry.stopType !== "customer" && entry.customerSourceId !== null,
    )
  ) {
    throw new ValidationFailure(
      `${field}.orderedStops`,
      "Referensi pelanggan hanya boleh ada pada titik pelanggan.",
    );
  }
  const estimate = record(input.estimate, `${field}.estimate`);
  const googleMapsSegments = array(
    input.googleMapsSegments,
    `${field}.googleMapsSegments`,
    100,
  )
    .map((segment, index) =>
      googleMapsSegment(segment, `${field}.googleMapsSegments.${index}`),
    )
    .sort((left, right) => left.index - right.index);
  if (googleMapsSegments.some((segment, index) => segment.index !== index)) {
    throw new ValidationFailure(
      `${field}.googleMapsSegments`,
      "Segmen Google Maps harus berurutan.",
    );
  }
  return {
    sourceId: sourceId(input.routePlanId, `${field}.routePlanId`),
    orderedStops,
    estimate: {
      totalDistanceMeters: finiteNumber(
        estimate.totalDistanceMeters,
        `${field}.estimate.totalDistanceMeters`,
        0,
        9_999_999_999.99,
      ),
      totalDurationSeconds: finiteNumber(
        estimate.totalDurationSeconds,
        `${field}.estimate.totalDurationSeconds`,
        0,
        9_999_999_999.99,
      ),
      estimatedFuelLiters: finiteNumber(
        estimate.estimatedFuelLiters,
        `${field}.estimate.estimatedFuelLiters`,
        0,
        999_999_999.999,
      ),
      estimatedFuelCost: finiteNumber(
        estimate.estimatedFuelCost,
        `${field}.estimate.estimatedFuelCost`,
        0,
        9_999_999_999_999.99,
      ),
    },
    routeGeometry: geometry(input.routeGeometry, `${field}.routeGeometry`),
    googleMapsSegments,
    createdAt: timestamp(input.createdAt, `${field}.createdAt`),
  };
}

function assertUniqueSourceIds(
  values: Array<{ sourceId: string }>,
  field: string,
): void {
  if (new Set(values.map((value) => value.sourceId)).size !== values.length) {
    throw new ValidationFailure(field, "ID sumber harus unik.");
  }
}

function compareSourceIds(
  left: { sourceId: string },
  right: { sourceId: string },
): number {
  if (left.sourceId < right.sourceId) return -1;
  if (left.sourceId > right.sourceId) return 1;
  return 0;
}

export function validateAndCanonicalizeGuestImport(
  value: unknown,
): GuestImportValidationResult {
  try {
    const serialized = JSON.stringify(value);
    if (new TextEncoder().encode(serialized).byteLength > MAX_PAYLOAD_BYTES) {
      throw new ValidationFailure("envelope", "Payload melebihi batas ukuran.");
    }
    const input = record(value, "envelope");
    if (input.version !== 1) {
      throw new ValidationFailure("envelope.version", "Versi data tamu tidak didukung.");
    }
    const customers = array(
      input.customers,
      "envelope.customers",
      MAX_CUSTOMERS,
    )
      .map((entry, index) => customer(entry, `envelope.customers.${index}`))
      .sort(compareSourceIds);
    const savedAddresses = array(
      input.savedAddresses,
      "envelope.savedAddresses",
      MAX_ADDRESSES,
    )
      .map((entry, index) =>
        savedAddress(entry, `envelope.savedAddresses.${index}`),
      )
      .sort(compareSourceIds);
    const histories = array(input.history, "envelope.history", MAX_HISTORY)
      .map((entry, index) => history(entry, `envelope.history.${index}`))
      .sort(compareSourceIds);
    assertUniqueSourceIds(customers, "envelope.customers");
    assertUniqueSourceIds(savedAddresses, "envelope.savedAddresses");
    assertUniqueSourceIds(histories, "envelope.history");

    return {
      success: true,
      data: {
        version: 1,
        guestId: sourceId(input.guestId, "envelope.guestId"),
        customers,
        savedAddresses,
        vehicleFuelSettings: settings(
          input.vehicleFuelSettings,
          "envelope.vehicleFuelSettings",
        ),
        history: histories,
      },
      errors: [],
    };
  } catch (validationError) {
    if (validationError instanceof ValidationFailure) {
      return {
        success: false,
        errors: [
          { field: validationError.field, message: validationError.message },
        ],
      };
    }
    return {
      success: false,
      errors: [{ field: "envelope", message: "Payload data tamu tidak valid." }],
    };
  }
}

export function canonicalGuestImportJson(value: CanonicalGuestImport): string {
  return JSON.stringify(value);
}
