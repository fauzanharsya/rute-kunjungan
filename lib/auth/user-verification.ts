export interface AuthUserVerificationResult<TUser> {
  user: TUser | null;
  failed: boolean;
}

export async function verifyCurrentAuthUser<TUser>(
  getUser: () => Promise<{
    data: { user: TUser | null };
    error: unknown;
  }>,
): Promise<AuthUserVerificationResult<TUser>> {
  try {
    const { data, error } = await getUser();
    return { user: data.user, failed: error !== null };
  } catch {
    return { user: null, failed: true };
  }
}
