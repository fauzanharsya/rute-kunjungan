import { NextResponse } from "next/server";

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown> | ApiErrorDetail[];
  };
}

export interface ApiSuccessBody<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export function successResponse<T>(
  data: T,
  meta?: Record<string, unknown>,
  status = 200
): NextResponse<ApiSuccessBody<T>> {
  return NextResponse.json({ data, meta }, { status });
}

export function errorResponse(
  code: string,
  message: string,
  status: number,
  details?: Record<string, unknown> | ApiErrorDetail[]
): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        details,
      },
    },
    { status }
  );
}

export function validationError(
  details: ApiErrorDetail[]
): NextResponse<ApiErrorBody> {
  return errorResponse(
    "VALIDATION_ERROR",
    "Input tidak valid.",
    400,
    details
  );
}

export function unauthorizedError(
  message = "Sesi tidak valid. Silakan masuk kembali."
): NextResponse<ApiErrorBody> {
  return errorResponse("UNAUTHORIZED", message, 401);
}

export function forbiddenError(
  message = "Anda tidak memiliki akses ke data ini."
): NextResponse<ApiErrorBody> {
  return errorResponse("FORBIDDEN", message, 403);
}

export function notFoundError(
  message = "Data tidak ditemukan."
): NextResponse<ApiErrorBody> {
  return errorResponse("NOT_FOUND", message, 404);
}

export function conflictError(
  message = "Data sedang digunakan atau sudah ada."
): NextResponse<ApiErrorBody> {
  return errorResponse("CONFLICT", message, 409);
}

export function providerError(
  message = "Layanan rute atau geocoding tidak tersedia."
): NextResponse<ApiErrorBody> {
  return errorResponse("PROVIDER_ERROR", message, 502);
}
