const DEFAULT_HOST_REDIRECT = "/dashboard";

const ALLOWED_REDIRECT_PREFIXES = [
  "/dashboard",
  "/settings",
  "/reset-password",
  "/room",
] as const;

/**
 * Validates post-auth redirect targets to prevent open-redirect vulnerabilities.
 * Only same-origin relative paths under allowlisted prefixes are accepted.
 */
export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_HOST_REDIRECT;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return DEFAULT_HOST_REDIRECT;
  }

  const pathOnly = trimmed.split("?")[0]?.split("#")[0] ?? "";
  const allowed = ALLOWED_REDIRECT_PREFIXES.some(
    (prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`),
  );

  return allowed ? trimmed : DEFAULT_HOST_REDIRECT;
}
