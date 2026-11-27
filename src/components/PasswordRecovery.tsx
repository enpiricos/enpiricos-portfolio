import { useEffect, useState } from "react";
import { ArrowLeft, Check, KeyRound, LoaderCircle, LockKeyhole, Mail, Send } from "lucide-react";

export type RecoveryMode = "request" | "checking" | "verified" | "invalid" | "complete";
type Props = {
  mode: RecoveryMode;
  initialEmail: string;
  emailLocked: boolean;
  busy: boolean;
  request: (email: string) => Promise<boolean>;
  save: (password: string) => Promise<boolean>;
  report: (message: string) => void;
  back: () => void;
  retry: () => void;
};

export function PasswordRecovery({ mode, initialEmail, emailLocked, busy, request, save, report, back, retry }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [sent, setSent] = useState(false);
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (emailLocked && initialEmail) setEmail(initialEmail);
  }, [emailLocked, initialEmail]);
  useEffect(() => {
    if (!remaining) return;
    const timer = window.setTimeout(() => setRemaining(value => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);
  useEffect(() => {
    if (mode !== "verified") { setPassword(""); setConfirmation(""); }
  }, [mode]);

  if (mode === "checking") return <div className="auth-message"><LoaderCircle className="spin" /><h1>Validando link…</h1><p>Aguarde a confirmação segura do seu e-mail.</p></div>;
  if (mode === "invalid") return <div className="auth-message"><KeyRound /><h1>Link inválido ou expirado</h1><p>Solicite um novo e-mail. Não é possível definir uma senha sem validar o link.</p><button type="button" className="admin-primary" disabled={busy} onClick={retry}><Send />Solicitar novo link</button><button type="button" className="auth-link" disabled={busy} onClick={back}><ArrowLeft />Voltar</button></div>;
  if (mode === "complete") return <div className="auth-message"><Check /><h1>Senha alterada</h1><p>Sua nova senha foi salva. Use-a nos próximos acessos.</p><button type="button" className="admin-primary" onClick={back}>Ir para o painel</button></div>;

  if (mode === "verified") return <>
    <h1>Definir nova senha</h1>
    <p className="auth-description">Link de e-mail validado. Escolha uma senha com pelo menos 12 caracteres.</p>
    <form className="admin-form" onSubmit={async event => {
      event.preventDefault();
      if (password.length < 12) return report("Use uma senha com pelo menos 12 caracteres.");
      if (password !== confirmation) return report("As senhas não coincidem.");
      if (await save(password)) { setPassword(""); setConfirmation(""); }
    }}>
      <fieldset disabled={busy}>
        <label className="form-field"><span className="field-heading"><LockKeyhole />Nova senha</span><input type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={event => setPassword(event.target.value)} /></label>
        <label className="form-field"><span className="field-heading"><LockKeyhole />Confirmar nova senha</span><input type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
        <button type="submit" className="admin-primary">{busy ? <LoaderCircle className="spin" /> : <KeyRound />}{busy ? "Salvando…" : "Salvar nova senha"}</button>
      </fieldset>
    </form>
    <button type="button" className="auth-link" disabled={busy} onClick={back}><ArrowLeft />Cancelar</button>
  </>;

  return <>
    <h1>Recuperar acesso</h1>
    <p className="auth-description">Enviaremos um link para confirmar seu e-mail e permitir a criação de uma nova senha. Você não precisa lembrar a senha atual.</p>
    <form className="admin-form" onSubmit={async event => {
      event.preventDefault();
      if (remaining || busy) return;
      if (await request(email.trim())) { setSent(true); setRemaining(60); }
    }}>
      <fieldset disabled={busy}>
        <label className="form-field"><span className="field-heading"><Mail />E-mail</span><input type="email" autoComplete="email" required value={email} readOnly={emailLocked} onChange={event => setEmail(event.target.value)} /></label>
        <button type="submit" className="admin-primary" disabled={remaining > 0}>{busy ? <LoaderCircle className="spin" /> : <Send />}{remaining > 0 ? `Reenviar em ${remaining}s` : sent ? "Reenviar link" : "Enviar link por e-mail"}</button>
      </fieldset>
    </form>
    {sent && <p className="auth-email-confirmation">Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.</p>}
    <p className="auth-description">Confira também a pasta de spam. O link é temporário e não deve ser compartilhado.</p>
    <button type="button" className="auth-link" disabled={busy} onClick={back}><ArrowLeft />Voltar</button>
  </>;
}
