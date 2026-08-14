import { getAuthenticatedUser } from "@/lib/auth/server";
import { getAuthIdentity } from "@/lib/auth/identity";
import {
  GuestImportConflictError,
  importGuestData,
} from "@/lib/db/guest-import";
import { validateAndCanonicalizeGuestImport } from "@/lib/guest/import-validation";
import {
  errorResponse,
  successResponse,
  unauthorizedError,
  validationError,
} from "@/lib/api/response";

const importGuestDependencies = {
  getAuthenticatedUser,
  importGuestData,
};

const MAX_IMPORT_BODY_BYTES = 2_000_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function readBoundedBody(request: Request): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_IMPORT_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function handleImportGuest(
  request: Request,
  dependencies: typeof importGuestDependencies,
) {
  const user = await dependencies.getAuthenticatedUser();
  if (!user) return unauthorizedError();

  let rawBody: Uint8Array | null;
  try {
    rawBody = await readBoundedBody(request);
  } catch {
    return validationError([
      { field: "body", message: "Body request harus berupa JSON yang valid." },
    ]);
  }
  if (!rawBody) {
    return errorResponse(
      "PAYLOAD_TOO_LARGE",
      "Data tamu melebihi batas ukuran.",
      413,
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(rawBody)) as unknown;
  } catch {
    return validationError([
      { field: "body", message: "Body request harus berupa JSON yang valid." },
    ]);
  }

  const expectedUserId = isRecord(body) ? body.expectedUserId : undefined;
  if (typeof expectedUserId !== "string" || expectedUserId.length === 0) {
    return validationError([
      { field: "expectedUserId", message: "Identitas tujuan impor tidak valid." },
    ]);
  }
  if (expectedUserId !== user.id) {
    return errorResponse(
      "IMPORT_IDENTITY_MISMATCH",
      "Identitas tujuan impor tidak sesuai dengan sesi aktif.",
      403,
    );
  }

  const envelope = isRecord(body) ? body.envelope : undefined;
  const validation = validateAndCanonicalizeGuestImport(envelope);
  if (!validation.success || !validation.data) {
    return validationError(validation.errors);
  }

  try {
    const result = await dependencies.importGuestData({
      identity: getAuthIdentity(user),
      envelope: validation.data,
    });
    return successResponse(result);
  } catch (error) {
    if (error instanceof GuestImportConflictError) {
      return errorResponse("IMPORT_CONFLICT", error.message, 409);
    }
    return errorResponse(
      "IMPORT_FAILED",
      "Data tamu belum dapat diimpor. Tidak ada data yang disimpan.",
      500,
    );
  }
}

export async function POST(request: Request) {
  return handleImportGuest(request, importGuestDependencies);
}
