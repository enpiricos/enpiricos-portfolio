import type { Session } from "@supabase/supabase-js";

const intentKey = "portfolio:password-recovery-pending";
export function recoveryPending() {
  try { return sessionStorage.getItem(intentKey) === "true"; } catch { return false; }
}
export function setRecoveryPending(pending: boolean) {
  try {
    if (pending) sessionStorage.setItem(intentKey, "true");
    else sessionStorage.removeItem(intentKey);
  } catch { /* Blocked storage must never create a recovery grant. */ }
}
/** Inspect only a token already validated by Auth/getUser; decoding is not verification. */
export function hasRecoveryMethod(session: Session) {
  try {
    const encoded = session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(encoded));
    return Array.isArray(claims.amr) && claims.amr.some((entry: { method?: string }) => entry.method === "recovery");
  } catch { return false; }
}
/** URL/storage markers choose a screen only; they never grant password changes. */
export function hasRecoveryCallback() {
  const query = new URLSearchParams(window.location.search);
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  return recoveryPending() || query.get("flow") === "recovery"
    || fragment.get("type") === "recovery"
    || [query.get("error_code"), fragment.get("error_code")].includes("otp_expired");
}

export function hasRecoveryError() {
  const query = new URLSearchParams(window.location.search);
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  return ["error", "error_code", "error_description"].some(key => query.has(key) || fragment.has(key));
}

export function clearRecoveryUrl() {
  // Clear the current address without adding another browser history entry.
  window.history.replaceState(window.history.state, "", "/admin");
}
