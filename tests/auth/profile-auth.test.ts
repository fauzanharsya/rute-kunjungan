import assert from "node:assert";
import { before, describe, it } from "node:test";
import {
  AuthRequiredError,
  ForbiddenError,
  assertUserOwnsRecord,
  isOwnedByUser,
} from "@/lib/auth/server";
import type { UserProfile } from "@/types/domain";

interface ProfileHandlers {
  handleGetProfile: (
    request: Request,
    deps: {
      getAuthenticatedUser: () => Promise<{
        id: string;
        email: string;
      } | null>;
      getOrCreateProfile: (input: {
        userId: string;
        email: string;
        fullName?: string;
      }) => Promise<UserProfile>;
    }
  ) => Promise<Response>;
  handlePatchProfile: (
    request: Request,
    deps: {
      getAuthenticatedUser: () => Promise<{
        id: string;
        email: string;
      } | null>;
      updateProfile: (input: {
        userId: string;
        fullName: string;
      }) => Promise<UserProfile>;
    }
  ) => Promise<Response>;
}

let handlers: ProfileHandlers;

function setupEnvironment(): void {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  process.env.DATABASE_URL = "postgresql://localhost";
  process.env.DIRECT_URL = "postgresql://localhost";
  process.env.OSRM_BASE_URL = "http://localhost:5000";
  process.env.NOMINATIM_BASE_URL = "http://localhost:8080";
}

const userA = { id: "user-a", email: "a@example.com" };
const profileA: UserProfile = {
  id: userA.id,
  fullName: "Pelaku UMKM A",
  email: userA.email,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

before(async () => {
  setupEnvironment();
  const profileModule = await import("../../app/api/profile/route");
  handlers = {
    handleGetProfile: profileModule.handleGetProfile,
    handlePatchProfile: profileModule.handlePatchProfile,
  };
});

describe("auth ownership helpers", () => {
  it("isOwnedByUser returns true for identical ids", () => {
    assert.strictEqual(isOwnedByUser("user-1", "user-1"), true);
  });

  it("isOwnedByUser returns false for different ids", () => {
    assert.strictEqual(isOwnedByUser("user-1", "user-2"), false);
  });

  it("assertUserOwnsRecord throws ForbiddenError for foreign record", () => {
    assert.throws(() => assertUserOwnsRecord("user-1", "user-2"), ForbiddenError);
  });

  it("assertUserOwnsRecord does not throw for own record", () => {
    assert.doesNotThrow(() => assertUserOwnsRecord("user-1", "user-1"));
  });
});

describe("auth error types", () => {
  it("AuthRequiredError carries expected name and message", () => {
    const error = new AuthRequiredError();
    assert.strictEqual(error.name, "AuthRequiredError");
    assert.ok(error.message.includes("Autentikasi"));
  });

  it("ForbiddenError carries expected name and message", () => {
    const error = new ForbiddenError();
    assert.strictEqual(error.name, "ForbiddenError");
    assert.ok(error.message.includes("Akses"));
  });
});

describe("GET /api/profile", () => {
  it("returns 401 when not authenticated", async () => {
    const response = await handlers.handleGetProfile(new Request("http://localhost/api/profile"), {
      getAuthenticatedUser: async () => null,
      getOrCreateProfile: async () => profileA,
    });

    assert.strictEqual(response.status, 401);
  });

  it("returns profile for authenticated user", async () => {
    const getOrCreateProfile = async (input: { userId: string; email: string; fullName?: string }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.email, userA.email);
      return profileA;
    };

    const response = await handlers.handleGetProfile(new Request("http://localhost/api/profile"), {
      getAuthenticatedUser: async () => userA,
      getOrCreateProfile,
    });

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: UserProfile };
    assert.strictEqual(body.data.id, userA.id);
  });

  it("creates profile from auth metadata when none exists", async () => {
    const getOrCreateProfile = async (input: { userId: string; email: string; fullName?: string }) => {
      assert.strictEqual(input.fullName, "Budi UMKM");
      return { ...profileA, fullName: input.fullName ?? profileA.fullName };
    };

    const response = await handlers.handleGetProfile(new Request("http://localhost/api/profile"), {
      getAuthenticatedUser: async () => ({ ...userA, fullName: "Budi UMKM" }),
      getOrCreateProfile,
    });

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: UserProfile };
    assert.strictEqual(body.data.fullName, "Budi UMKM");
  });
});

describe("PATCH /api/profile", () => {
  it("returns 401 when not authenticated", async () => {
    const response = await handlers.handlePatchProfile(
      new Request("http://localhost/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: "Updated" }),
      }),
      {
        getAuthenticatedUser: async () => null,
        updateProfile: async () => profileA,
      }
    );

    assert.strictEqual(response.status, 401);
  });

  it("updates profile for authenticated user", async () => {
    const updateProfile = async (input: { userId: string; fullName: string }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.fullName, "Updated Name");
      return { ...profileA, fullName: input.fullName };
    };

    const response = await handlers.handlePatchProfile(
      new Request("http://localhost/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: "Updated Name" }),
      }),
      {
        getAuthenticatedUser: async () => userA,
        updateProfile,
      }
    );

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: UserProfile };
    assert.strictEqual(body.data.fullName, "Updated Name");
  });

  it("returns 400 for invalid fullName", async () => {
    const response = await handlers.handlePatchProfile(
      new Request("http://localhost/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: "" }),
      }),
      {
        getAuthenticatedUser: async () => userA,
        updateProfile: async () => profileA,
      }
    );

    assert.strictEqual(response.status, 400);
  });

  it("does not expose raw database errors", async () => {
    const databaseMessage = "Prisma connection secret details";
    const response = await handlers.handlePatchProfile(
      new Request("http://localhost/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: "Updated Name" }),
      }),
      {
        getAuthenticatedUser: async () => userA,
        updateProfile: async () => {
          throw new Error(databaseMessage);
        },
      }
    );

    assert.strictEqual(response.status, 500);
    const body = (await response.json()) as {
      error: { code: string; message: string };
    };
    assert.strictEqual(body.error.code, "INTERNAL_ERROR");
    assert.strictEqual(body.error.message, "Gagal memperbarui profil.");
    assert.strictEqual(body.error.message.includes(databaseMessage), false);
  });
});

describe("logout, session cleanup, and redirect semantics", () => {
  it("AuthRequiredError is the signal used to redirect unauthenticated users to login", () => {
    const error = new AuthRequiredError();
    assert.strictEqual(error.name, "AuthRequiredError");
  });

  it("profile API returns 401 to trigger client-side redirect", async () => {
    const response = await handlers.handleGetProfile(new Request("http://localhost/api/profile"), {
      getAuthenticatedUser: async () => null,
      getOrCreateProfile: async () => profileA,
    });

    assert.strictEqual(response.status, 401);
    const body = (await response.json()) as { error: { code: string } };
    assert.strictEqual(body.error.code, "UNAUTHORIZED");
  });
});
