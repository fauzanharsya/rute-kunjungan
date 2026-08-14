import assert from "node:assert/strict";
import { describe, it } from "node:test";

describe("owned customer bulk lookup", () => {
  it("deduplicates IDs and preserves their first-seen order", async () => {
    process.env.DATABASE_URL = "postgresql://localhost";
    process.env.DIRECT_URL = "postgresql://localhost";
    const { prisma } = await import("@/lib/db/client");
    const { getOwnedCustomersByIds } = await import("@/lib/db/customers");
    const delegate = prisma.customer as unknown as {
      findMany: (args: unknown) => Promise<unknown[]>;
    };
    const originalFindMany = delegate.findMany;
    const timestamp = new Date("2026-08-14T00:00:00.000Z");
    const row = (id: string) => ({
      id,
      userId: "user-a",
      name: id,
      address: `Alamat ${id}`,
      phone: null,
      notes: null,
      latitude: { toNumber: () => -6.2 },
      longitude: { toNumber: () => 106.8 },
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    delegate.findMany = async (args) => {
      assert.deepEqual(args, {
        where: { userId: "user-a", id: { in: ["customer-b", "customer-a"] } },
      });
      return [row("customer-a"), row("customer-b")];
    };

    try {
      const customers = await getOwnedCustomersByIds({
        userId: "user-a",
        customerIds: ["customer-b", "customer-a", "customer-b"],
      });
      assert.deepEqual(
        customers.map((customer) => customer.id),
        ["customer-b", "customer-a"],
      );
    } finally {
      delegate.findMany = originalFindMany;
    }
  });
});
