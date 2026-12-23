/**
 * Where to go after signing in, from a `?next=` value. Only paths on this app are allowed: "//evil.com",
 * "/\evil.com" and full URLs would send a person to another site straight after a real sign-in (open redirect).
 */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  try {
    const base = "https://app.invalid";
    const url = new URL(next, base);
    if (url.origin !== base) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
