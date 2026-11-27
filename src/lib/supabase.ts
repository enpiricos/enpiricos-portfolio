import { createClient } from "@supabase/supabase-js";
import type { Session } from "@supabase/supabase-js";
import { hasRecoveryMethod, setRecoveryPending } from "./authRecovery";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabaseConfigured = Boolean(url && anonKey);
export const supabase = supabaseConfigured ? createClient(url!, anonKey!) : null;

// Register before React mounts so a fast Auth callback cannot lose its event.
supabase?.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY" && session && hasRecoveryMethod(session)) setRecoveryPending(true, session);
  if (event === "SIGNED_OUT") setRecoveryPending(false);
});

/** A concurrent login in another tab must never change the password target. */
export async function updateRecoveryPassword(session: Session, password: string) {
  if (!url || !anonKey) throw new Error("Autenticação não configurada.");
  const recoveryClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "portfolio-password-recovery-isolated",
    },
  });
  const validated = await recoveryClient.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  if (validated.error) return { error: validated.error };
  if (!validated.data.session || validated.data.user?.id !== session.user.id || !hasRecoveryMethod(validated.data.session)) {
    throw new Error("Valide um novo link de recuperação antes de alterar a senha.");
  }
  return recoveryClient.auth.updateUser({ password });
}
