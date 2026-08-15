export async function settleProxyAuthClaims(
  getClaims: () => Promise<unknown>,
): Promise<"resolved" | "unavailable"> {
  try {
    await getClaims();
    return "resolved";
  } catch {
    return "unavailable";
  }
}
