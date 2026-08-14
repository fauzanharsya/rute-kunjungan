const allowedRedirectRoots = [
  "/beranda",
  "/pelanggan",
  "/pengaturan",
  "/profil",
  "/riwayat",
  "/rute",
] as const;

export function resolveAuthCallbackRedirect(
  candidate: string | null,
  fallback = "/beranda",
): string {
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return fallback;
  }
  if (candidate.includes("\\") || /[\u0000-\u001f\u007f]/.test(candidate)) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate, "https://internal.invalid");
  } catch {
    return fallback;
  }

  if (parsed.origin !== "https://internal.invalid") return fallback;
  const allowed = allowedRedirectRoots.some(
    (root) => parsed.pathname === root || parsed.pathname.startsWith(`${root}/`),
  );
  return allowed ? `${parsed.pathname}${parsed.search}${parsed.hash}` : fallback;
}
