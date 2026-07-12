import { prisma } from "@/lib/db/client";
import type { SavedAddress } from "@/types/domain";
import type { AddressInput } from "@/lib/validation/domain";

export { AddressInput };

function mapToDomainAddress(address: {
  id: string;
  userId: string;
  label: string;
  category: string | null;
  address: string;
  latitude: { toNumber: () => number };
  longitude: { toNumber: () => number };
  createdAt: Date;
  updatedAt: Date;
}): SavedAddress {
  return {
    id: address.id,
    userId: address.userId,
    label: address.label,
    category: address.category,
    address: address.address,
    latitude: address.latitude.toNumber(),
    longitude: address.longitude.toNumber(),
    createdAt: address.createdAt.toISOString(),
    updatedAt: address.updatedAt.toISOString(),
  };
}

export async function listSavedAddresses(userId: string): Promise<SavedAddress[]> {
  const addresses = await prisma.savedAddress.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  return addresses.map(mapToDomainAddress);
}

export async function getSavedAddress({
  userId,
  addressId,
}: {
  userId: string;
  addressId: string;
}): Promise<SavedAddress | null> {
  const address = await prisma.savedAddress.findFirst({
    where: { id: addressId, userId },
  });

  return address ? mapToDomainAddress(address) : null;
}

export async function createSavedAddress({
  userId,
  data,
}: {
  userId: string;
  data: AddressInput;
}): Promise<SavedAddress> {
  const address = await prisma.savedAddress.create({
    data: {
      userId,
      label: data.label,
      category: data.category ?? null,
      address: data.address,
      latitude: data.latitude,
      longitude: data.longitude,
    },
  });

  return mapToDomainAddress(address);
}

export async function updateSavedAddress({
  userId,
  addressId,
  data,
}: {
  userId: string;
  addressId: string;
  data: Partial<AddressInput>;
}): Promise<SavedAddress> {
  const updated = await prisma.savedAddress.updateMany({
    where: { id: addressId, userId },
    data: {
      ...(data.label !== undefined && { label: data.label }),
      ...(data.category !== undefined && { category: data.category }),
      ...(data.address !== undefined && { address: data.address }),
      ...(data.latitude !== undefined && { latitude: data.latitude }),
      ...(data.longitude !== undefined && { longitude: data.longitude }),
    },
  });

  if (updated.count === 0) {
    throw new SavedAddressNotFoundError();
  }

  const address = await prisma.savedAddress.findFirst({
    where: { id: addressId, userId },
  });

  if (!address) {
    throw new SavedAddressNotFoundError();
  }

  return mapToDomainAddress(address);
}

export async function deleteSavedAddress({
  userId,
  addressId,
}: {
  userId: string;
  addressId: string;
}): Promise<SavedAddress> {
  const existing = await prisma.savedAddress.findFirst({
    where: { id: addressId, userId },
  });

  if (!existing) {
    throw new SavedAddressNotFoundError();
  }

  await prisma.savedAddress.delete({
    where: { id: addressId },
  });

  return mapToDomainAddress(existing);
}

export class SavedAddressNotFoundError extends Error {
  constructor(message = "Alamat tersimpan tidak ditemukan.") {
    super(message);
    this.name = "SavedAddressNotFoundError";
  }
}

export class SavedAddressInActiveDraftError extends Error {
  constructor(message = "Alamat sedang digunakan dalam rute aktif.") {
    super(message);
    this.name = "SavedAddressInActiveDraftError";
  }
}

export function isSavedAddressInActiveServerDraft(_addressId: string): boolean {
  void _addressId;
  // MVP tidak menyimpan active route draft di server. Draft hanya ada di
  // client state / localStorage guest. Fungsi ini disediakan sebagai extension
  // point jika nanti ditambahkan tracking draft server-side.
  return false;
}
