import { prisma } from "@/lib/db/client";
import type { Customer as DomainCustomer } from "@/types/domain";

export interface CustomerInput {
  name: string;
  address: string;
  phone?: string | null;
  notes?: string | null;
  latitude: number;
  longitude: number;
}

function mapToDomainCustomer(
  customer: {
    id: string;
    userId: string;
    name: string;
    address: string;
    phone: string | null;
    notes: string | null;
    latitude: { toNumber: () => number };
    longitude: { toNumber: () => number };
    createdAt: Date;
    updatedAt: Date;
  }
): DomainCustomer {
  return {
    id: customer.id,
    userId: customer.userId,
    name: customer.name,
    address: customer.address,
    phone: customer.phone,
    notes: customer.notes,
    latitude: customer.latitude.toNumber(),
    longitude: customer.longitude.toNumber(),
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
  };
}

export async function listCustomers(
  userId: string,
  search?: string
): Promise<DomainCustomer[]> {
  const customers = await prisma.customer.findMany({
    where: {
      userId,
      ...(search && search.trim().length > 0
        ? {
            OR: [
              { name: { contains: search.trim(), mode: "insensitive" } },
              { address: { contains: search.trim(), mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  return customers.map(mapToDomainCustomer);
}

export async function getCustomer({
  userId,
  customerId,
}: {
  userId: string;
  customerId: string;
}): Promise<DomainCustomer | null> {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, userId },
  });

  return customer ? mapToDomainCustomer(customer) : null;
}

export async function getOwnedCustomersByIds({
  userId,
  customerIds,
}: {
  userId: string;
  customerIds: string[];
}): Promise<DomainCustomer[]> {
  const uniqueCustomerIds = [...new Set(customerIds)];
  const customers = await prisma.customer.findMany({
    where: { userId, id: { in: uniqueCustomerIds } },
  });
  const byId = new Map(
    customers.map((customer) => [customer.id, mapToDomainCustomer(customer)]),
  );
  return uniqueCustomerIds.flatMap((customerId) => {
    const customer = byId.get(customerId);
    return customer ? [customer] : [];
  });
}

export async function createCustomer({
  userId,
  data,
}: {
  userId: string;
  data: CustomerInput;
}): Promise<DomainCustomer> {
  const customer = await prisma.customer.create({
    data: {
      userId,
      name: data.name,
      address: data.address,
      phone: data.phone ?? null,
      notes: data.notes ?? null,
      latitude: data.latitude,
      longitude: data.longitude,
    },
  });

  return mapToDomainCustomer(customer);
}

export async function updateCustomer({
  userId,
  customerId,
  data,
}: {
  userId: string;
  customerId: string;
  data: Partial<CustomerInput>;
}): Promise<DomainCustomer> {
  const customer = await prisma.customer.updateMany({
    where: { id: customerId, userId },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.address !== undefined && { address: data.address }),
      ...(data.phone !== undefined && { phone: data.phone }),
      ...(data.notes !== undefined && { notes: data.notes }),
      ...(data.latitude !== undefined && { latitude: data.latitude }),
      ...(data.longitude !== undefined && { longitude: data.longitude }),
    },
  });

  if (customer.count === 0) {
    throw new CustomerNotFoundError();
  }

  const updated = await prisma.customer.findFirst({
    where: { id: customerId, userId },
  });

  if (!updated) {
    throw new CustomerNotFoundError();
  }

  return mapToDomainCustomer(updated);
}

export async function deleteCustomer({
  userId,
  customerId,
}: {
  userId: string;
  customerId: string;
}): Promise<DomainCustomer> {
  const existing = await prisma.customer.findFirst({
    where: { id: customerId, userId },
  });

  if (!existing) {
    throw new CustomerNotFoundError();
  }

  await prisma.customer.delete({
    where: { id: customerId },
  });

  return mapToDomainCustomer(existing);
}

export class CustomerNotFoundError extends Error {
  constructor(message = "Pelanggan tidak ditemukan.") {
    super(message);
    this.name = "CustomerNotFoundError";
  }
}

export class CustomerInActiveDraftError extends Error {
  constructor(message = "Pelanggan sedang digunakan dalam rute aktif.") {
    super(message);
    this.name = "CustomerInActiveDraftError";
  }
}

export function isCustomerInActiveServerDraft(_customerId: string): boolean {
  void _customerId;
  // MVP tidak menyimpan active route draft di server. Draft hanya ada di
  // client state / localStorage guest. Oleh karena itu backend tidak memiliki
  // mekanisme untuk mendeteksi draft aktif secara server-side. Fungsi ini
  // disediakan sebagai extension point jika nanti ditambahkan tracking draft.
  return false;
}
