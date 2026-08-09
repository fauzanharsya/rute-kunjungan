import type {
  Customer,
  LocationPoint,
  VehicleFuelSettings,
} from "@/types/domain";

export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export function validateRequiredString(
  value: unknown,
  field: string,
  minLength: number,
  maxLength: number
): ValidationError | undefined {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { field, message: `${field} wajib diisi.` };
  }

  const length = value.trim().length;
  if (length < minLength) {
    return { field, message: `${field} minimal ${minLength} karakter.` };
  }
  if (length > maxLength) {
    return { field, message: `${field} maksimal ${maxLength} karakter.` };
  }

  return undefined;
}

export function validateLatitude(latitude: unknown): ValidationError | undefined {
  if (typeof latitude !== "number" || !Number.isFinite(latitude)) {
    return { field: "latitude", message: "Latitude harus berupa angka." };
  }
  if (latitude < -90 || latitude > 90) {
    return { field: "latitude", message: "Latitude harus antara -90 dan 90." };
  }
  return undefined;
}

export function validateLongitude(
  longitude: unknown
): ValidationError | undefined {
  if (typeof longitude !== "number" || !Number.isFinite(longitude)) {
    return { field: "longitude", message: "Longitude harus berupa angka." };
  }
  if (longitude < -180 || longitude > 180) {
    return {
      field: "longitude",
      message: "Longitude harus antara -180 dan 180.",
    };
  }
  return undefined;
}

export function validateCoordinatePair(
  latitude: unknown,
  longitude: unknown
): ValidationError | undefined {
  return validateLatitude(latitude) ?? validateLongitude(longitude);
}

export function validateLocationPoint(
  point: unknown,
  fieldPrefix: string
): ValidationError | undefined {
  if (point === null || point === undefined) {
    return { field: fieldPrefix, message: `${fieldPrefix} wajib diisi.` };
  }

  if (typeof point !== "object" || point === null) {
    return { field: fieldPrefix, message: `${fieldPrefix} tidak valid.` };
  }

  const p = point as Record<string, unknown>;

  const labelError = validateRequiredString(p.label, `${fieldPrefix}.label`, 1, 120);
  if (labelError) return labelError;

  const addressError = validateRequiredString(
    p.address,
    `${fieldPrefix}.address`,
    1,
    500
  );
  if (addressError) return addressError;

  const coordinateError = validateCoordinatePair(p.latitude, p.longitude);
  if (coordinateError) {
    return {
      field: `${fieldPrefix}.${coordinateError.field}`,
      message: coordinateError.message,
    };
  }

  const validSources = ["gps", "map", "search", "saved_address", "customer", "manual"];
  if (typeof p.source !== "string" || !validSources.includes(p.source)) {
    return {
      field: `${fieldPrefix}.source`,
      message: `Sumber ${fieldPrefix} tidak valid.`,
    };
  }

  return undefined;
}

export interface RouteOptimizationInput {
  startPoint: LocationPoint;
  customers: Pick<Customer, "id" | "name" | "address" | "latitude" | "longitude">[];
  endPoint: LocationPoint;
}

export function validateRouteOptimizationInput(
  input: unknown
): ValidationResult {
  const errors: ValidationError[] = [];

  if (typeof input !== "object" || input === null) {
    return { valid: false, errors: [{ field: "input", message: "Input tidak valid." }] };
  }

  const data = input as Partial<RouteOptimizationInput>;

  const startError = validateLocationPoint(data.startPoint, "startPoint");
  if (startError) errors.push(startError);

  if (!Array.isArray(data.customers) || data.customers.length === 0) {
    errors.push({
      field: "customers",
      message: "Pilih minimal satu pelanggan untuk dijadwalkan kunjungan.",
    });
  } else {
    data.customers.forEach((customer, index) => {
      const idError = validateRequiredString(
        customer.id,
        `customers[${index}].id`,
        1,
        120
      );
      if (idError) errors.push(idError);

      const nameError = validateRequiredString(
        customer.name,
        `customers[${index}].name`,
        1,
        120
      );
      if (nameError) errors.push(nameError);

      const addressError = validateRequiredString(
        customer.address,
        `customers[${index}].address`,
        1,
        500
      );
      if (addressError) errors.push(addressError);

      const coordinateError = validateCoordinatePair(
        customer.latitude,
        customer.longitude
      );
      if (coordinateError) {
        errors.push({
          field: `customers[${index}].${coordinateError.field}`,
          message: coordinateError.message,
        });
      }
    });
  }

  const endError = validateLocationPoint(data.endPoint, "endPoint");
  if (endError) errors.push(endError);

  return { valid: errors.length === 0, errors };
}

export interface CustomerInput {
  name: string;
  address: string;
  phone?: string | null;
  notes?: string | null;
  latitude: number;
  longitude: number;
}

export function validateCustomerInput(input: unknown): ValidationResult {
  const errors: ValidationError[] = [];

  if (typeof input !== "object" || input === null) {
    return { valid: false, errors: [{ field: "input", message: "Input tidak valid." }] };
  }

  const data = input as Partial<CustomerInput>;

  const nameError = validateRequiredString(data.name, "name", 1, 120);
  if (nameError) errors.push(nameError);

  const addressError = validateRequiredString(data.address, "address", 1, 500);
  if (addressError) errors.push(addressError);

  if (data.phone !== undefined && data.phone !== null) {
    const phoneError = validateRequiredString(data.phone, "phone", 1, 50);
    if (phoneError) errors.push(phoneError);
  }

  if (data.notes !== undefined && data.notes !== null) {
    const notesError = validateRequiredString(data.notes, "notes", 1, 1000);
    if (notesError) errors.push(notesError);
  }

  const coordinateError = validateCoordinatePair(data.latitude, data.longitude);
  if (coordinateError) errors.push(coordinateError);

  return { valid: errors.length === 0, errors };
}

export interface AddressInput {
  label: string;
  category?: string | null;
  address: string;
  latitude: number;
  longitude: number;
}

export function validateAddressInput(input: unknown): ValidationResult {
  const errors: ValidationError[] = [];

  if (typeof input !== "object" || input === null) {
    return { valid: false, errors: [{ field: "input", message: "Input tidak valid." }] };
  }

  const data = input as Partial<AddressInput>;

  const labelError = validateRequiredString(data.label, "label", 1, 120);
  if (labelError) errors.push(labelError);

  if (data.category !== undefined && data.category !== null) {
    const categoryError = validateRequiredString(data.category, "category", 1, 50);
    if (categoryError) errors.push(categoryError);
  }

  const addressError = validateRequiredString(data.address, "address", 1, 500);
  if (addressError) errors.push(addressError);

  const coordinateError = validateCoordinatePair(data.latitude, data.longitude);
  if (coordinateError) errors.push(coordinateError);

  return { valid: errors.length === 0, errors };
}

export function validateVehicleFuelSettings(
  input: unknown
): ValidationResult {
  const errors: ValidationError[] = [];

  if (typeof input !== "object" || input === null) {
    return { valid: false, errors: [{ field: "input", message: "Input tidak valid." }] };
  }

  const data = input as Partial<VehicleFuelSettings>;

  if (
    typeof data.fuelConsumptionKmPerLiter !== "number" ||
    Number.isNaN(data.fuelConsumptionKmPerLiter) ||
    data.fuelConsumptionKmPerLiter <= 0
  ) {
    errors.push({
      field: "fuelConsumptionKmPerLiter",
      message: "Konsumsi bahan bakar harus lebih besar dari 0.",
    });
  }

  if (
    typeof data.fuelPricePerLiter !== "number" ||
    Number.isNaN(data.fuelPricePerLiter) ||
    data.fuelPricePerLiter < 0
  ) {
    errors.push({
      field: "fuelPricePerLiter",
      message: "Harga bahan bakar tidak boleh negatif.",
    });
  }

  if (data.fuelType !== undefined && data.fuelType !== null) {
    const fuelTypeError = validateRequiredString(data.fuelType, "fuelType", 1, 50);
    if (fuelTypeError) errors.push(fuelTypeError);
  }

  return { valid: errors.length === 0, errors };
}
