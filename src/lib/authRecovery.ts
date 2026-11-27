import type { Session } from "@supabase/supabase-js";

const intentKey = "portfolio:password-recovery-pending";
function sessionClaims(session: Session) {
  const encoded = session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(encoded));
}
/** A marker only chooses the screen; resuming requires the same verified Auth session. */
export function recoveryPending(session?: Session) {
  try {
    const raw = sessionStorage.getItem(intentKey);
    if (!session) return raw !== null;
    if (!raw) return false;
    const intent = JSON.parse(raw);
    const claims = sessionClaims(session);
    return typeof intent.sessionId === "string" && intent.sessionId.length > 0
      && intent.userId === session.user.id && intent.sessionId === claims.session_id
      && typeof intent.createdAt === "number" && intent.createdAt <= Date.now()
      && Date.now() - intent.createdAt < 60 * 60 * 1000;
  } catch { return false; }
}
export function setRecoveryPending(pending: boolean, session?: Session) {
  try {
    if (!pending || !session) return sessionStorage.removeItem(intentKey);
    const claims = sessionClaims(session);
    if (typeof claims.session_id !== "string" || !claims.session_id) return sessionStorage.removeItem(intentKey);
    sessionStorage.setItem(intentKey, JSON.stringify({
      userId: session.user.id, sessionId: claims.session_id, createdAt: Date.now(),
    }));
  } catch { /* Blocked storage must never create a recovery grant. */ }
}
/** Inspect only a token already validated by Auth/getUser; decoding is not verification. */
export function hasRecoveryMethod(session: Session) {
  try {
    const claims = sessionClaims(session);
    // Supabase GET /verify issues OTP sessions for implicit recovery links.
    // The PASSWORD_RECOVERY event + bound marker establish the UX flow, not AMR alone.
    return Array.isArray(claims.amr) && claims.amr.some((entry: { method?: string }) => entry.method === "recovery" || entry.method === "otp");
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
