import { prisma } from "@/lib/db/client";
import type { UserProfile } from "@/types/domain";

export interface ProfileInput {
  fullName: string;
}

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
  const existing = await prisma.userProfile.findUnique({
    where: { id: userId },
  });

  if (existing) {
    return mapToDomainProfile(existing);
  }

  const created = await prisma.userProfile.create({
    data: {
      id: userId,
      email,
      fullName: fullName ?? "",
    },
  });

  return mapToDomainProfile(created);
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
