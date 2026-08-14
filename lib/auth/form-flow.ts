export type AuthSessionRefreshResult =
  | { ok: true }
  | { ok: false; message: string };

export async function refreshSessionAfterAuthentication(
  refresh: () => Promise<void>,
): Promise<AuthSessionRefreshResult> {
  try {
    await refresh();
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "Autentikasi berhasil, tetapi sesi akun belum dapat dimuat. Silakan coba lagi.",
    };
  }
}
