"use client";
import type { AdminAuthResponse, AdminDTO, AdminLoginResponse, AdminTwoFactorChallenge, ApiErrorBody } from "@/contracts";
import { ADMIN_APP, APP_HEADER } from "@/contracts";

/**
 * Browser-side API client. Admins sign in through /admin/auth (the separate admins table), never /auth.
 * Access token lives in memory; refresh token is an httpOnly cookie.
 */
let accessToken: string | null = null;
let refreshing: Promise<AdminAuthResponse | null> | null = null;
const listeners = new Set<(r: AdminAuthResponse | null) => void>();

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
  /** Field errors from Zod validation, if any. */
  get fieldErrors(): Record<string, string[]> {
    const d = this.details as { fieldErrors?: Record<string, string[]> } | undefined;
    return d?.fieldErrors ?? {};
  }
}

export function setSession(r: AdminAuthResponse | null) {
  accessToken = r?.accessToken ?? null;
  listeners.forEach((l) => l(r));
}
/** After the admin edits their own profile: same session, updated name/email everywhere it's shown. */
export function updateSessionAdmin(admin: AdminDTO) {
  if (accessToken) setSession({ accessToken, admin });
}

/** /admin/auth routes that need a session (sign-in routes answer 401 for bad credentials and must not retry). */
const SIGNED_IN_AUTH_ROUTES = new Set([
  "/admin/auth/password",
  "/admin/auth/me",
  "/admin/auth/email/change",
  "/admin/auth/2fa",
  "/admin/auth/2fa/setup",
  "/admin/auth/2fa/enable",
  "/admin/auth/2fa/disable",
  "/admin/auth/2fa/recovery-codes",
]);

export function onSession(l: (r: AdminAuthResponse | null) => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

async function raw(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set(APP_HEADER, ADMIN_APP);
  if (init.body && !(init.body instanceof Blob) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  return fetch(`/api${path}`, { ...init, headers, credentials: "same-origin" });
}

/** Exchanges the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<AdminAuthResponse | null> {
  refreshing ??= (async () => {
    try {
      const res = await raw("/admin/auth/refresh", { method: "POST" });
      const body = res.ok ? ((await res.json()) as AdminAuthResponse) : null;
      setSession(body);
      return body;
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const req = { ...rest, body: json !== undefined ? JSON.stringify(json) : rest.body };
  let res = await raw(path, req);
  // Access token expired (or not loaded yet): refresh once and retry.
  // Sign-in routes answer 401 for bad credentials; only the signed-in /admin/auth routes refresh and retry.
  if (res.status === 401 && (!path.startsWith("/admin/auth/") || SIGNED_IN_AUTH_ROUTES.has(path))) {
    if (await refreshSession()) res = await raw(path, req);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (body as ApiErrorBody).error ?? { code: "HTTP_" + res.status, message: res.statusText };
    throw new ApiError(res.status, e.code, e.message, e.details);
  }
  return body as T;
}

export const isTwoFactorChallenge = (r: AdminLoginResponse): r is AdminTwoFactorChallenge => "twoFactorRequired" in r && r.twoFactorRequired === true;

/** Password step. With two-factor sign-in on, returns a challenge (no session yet): finish with loginTwoFactor. */
export async function login(email: string, password: string): Promise<AdminLoginResponse> {
  const r = await api<AdminLoginResponse>("/admin/auth/login", { method: "POST", json: { email, password } });
  if (!isTwoFactorChallenge(r)) setSession(r);
  return r;
}

/** Second sign-in step: a code from the authenticator app, or one recovery code. */
export async function loginTwoFactor(challengeToken: string, second: { code: string } | { recoveryCode: string }) {
  const r = await api<AdminAuthResponse>("/admin/auth/login/2fa", { method: "POST", json: { challengeToken, ...second } });
  setSession(r);
  return r;
}

export async function logout() {
  await api("/admin/auth/logout", { method: "POST" }).catch(() => undefined);
  setSession(null);
}
