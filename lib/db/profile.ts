import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import type { UserProfile } from "@/types/domain";

export interface ProfileInput {
  fullName: string;
}

type ProfileDatabase = Pick<Prisma.TransactionClient, "userProfile">;

function mapToDomainProfile(profile: {
  id: string;
  fullName: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}): UserProfile {
  return {
    id: profile.id,
    fullName: profile.fullName,
    email: profile.email,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

export async function getOrCreateProfile({
  userId,
  email,
  fullName,
}: {
  userId: string;
  email: string;
  fullName?: string;
}): Promise<UserProfile> {
  return ensureUserProfile({ userId, email, fullName });
}

export async function ensureUserProfile(
  {
    userId,
    email,
    fullName,
  }: {
    userId: string;
    email: string;
    fullName?: string;
  },
  database: ProfileDatabase = prisma,
): Promise<UserProfile> {
  const normalizedName = fullName?.trim() || email.split("@")[0] || "Pengguna";
  const profile = await database.userProfile.upsert({
    where: { id: userId },
    update: {},
    create: {
      id: userId,
      email,
      fullName: normalizedName.slice(0, 120),
    },
  });

  return mapToDomainProfile(profile);
}

export async function updateProfile({
  userId,
  fullName,
}: {
  userId: string;
  fullName: string;
}): Promise<UserProfile> {
  const updated = await prisma.userProfile.update({
    where: { id: userId },
    data: { fullName },
  });

  return mapToDomainProfile(updated);
}
