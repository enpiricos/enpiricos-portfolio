import { useEffect, useId, useRef, useState } from "react";
import { Check, Eye, EyeOff, FileUp, GraduationCap, LoaderCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { educationLimits, isEducation, safeEducationUrl, type Education } from "../lib/education";
import type { AdminUi } from "./AdminUi";
import "./EducationManager.css";

type Draft = Omit<Education, "id" | "created_at" | "year"> & { year: string };
const emptyDraft: Draft = { kind: "education", title: "", institution: "", description: "", year: "", logo_url: "", certificate_url: "", is_published: true };
const messageOf = (error: unknown) => error && typeof error === "object" && "message" in error
  ? String(error.message) : "Não foi possível concluir a operação. Tente novamente.";
const unavailable = (error: unknown) => error && typeof error === "object" && "code" in error && ["PGRST205", "42P01"].includes(String(error.code));
const imageExtensions: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };
const certificateExtensions: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export function EducationManager({ ui, notify }: { ui: AdminUi; notify: (message: string, error?: boolean) => void }) {
  const { Field, Modal, ImageUpload } = ui;
  const [education, setEducation] = useState<Education[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const lock = useRef(true);
  const mounted = useRef(false);
  const operationFocus = useRef<HTMLElement | null>(null);
  const [editor, setEditor] = useState<{ id?: string } | null>(null);
  const [draft, setDraft] = useState<Draft>({ ...emptyDraft });
  const visibilityHelp = useId();
  const fileHelp = useId();
  const certificate = safeEducationUrl(draft.certificate_url);

  useEffect(() => {
    if (busy) return;
    const previous = operationFocus.current;
    operationFocus.current = null;
    if (previous?.isConnected && document.activeElement === document.body) previous.focus();
  }, [busy]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    let active = true;
    lock.current = true;
    setStatus("loading");
    setLoadError("");
    void (async () => {
      try {
        if (!supabase) throw new Error("O Supabase não está configurado neste ambiente.");
        const result = await supabase.from("education").select("*").order("created_at").order("id");
        if (result.error) throw result.error;
        if (!Array.isArray(result.data) || !result.data.every(isEducation)) throw new Error("A consulta não confirmou os registros de formação.");
        if (active) { setEducation(result.data); setStatus("ready"); }
      } catch (error) {
        if (active) {
          setStatus("error");
          setLoadError(unavailable(error)
            ? "A tabela de formação ainda não está disponível. A estrutura de formação precisa estar instalada no banco antes de cadastrar."
            : `Não foi possível carregar a formação. ${messageOf(error)}`);
        }
      } finally { if (active) lock.current = false; }
    })();
    return () => { active = false; };
  }, [retry]);

  async function run(action: () => Promise<void>) {
    if (lock.current || status !== "ready") return;
    lock.current = true;
    operationFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setBusy(true);
    try { await action(); }
    catch (error) { if (mounted.current) notify(messageOf(error), true); }
    finally { lock.current = false; if (mounted.current) setBusy(false); }
  }
  function open(item?: Education) {
    if (lock.current || status !== "ready") return;
    setDraft(item ? { kind: item.kind, title: item.title, institution: item.institution, description: item.description,
      year: item.year === null ? "" : String(item.year), logo_url: item.logo_url, certificate_url: item.certificate_url, is_published: item.is_published } : { ...emptyDraft });
    setEditor(item ? { id: item.id } : {});
  }
  function close() { if (!lock.current) setEditor(null); }
  function save() {
    if (!editor) return;
    void run(async () => {
      if (!supabase) throw new Error("O Supabase não está configurado.");
      const title = draft.title.trim();
      const institution = draft.institution.trim();
      const description = draft.description.trim();
      if (!title) throw new Error("Informe o curso ou certificado.");
      if (!institution) throw new Error("Informe a instituição.");
      if (title.length > educationLimits.title || institution.length > educationLimits.institution || description.length > educationLimits.description) throw new Error("Respeite os limites de tamanho dos campos.");
      if (draft.kind !== "education" && draft.kind !== "certification") throw new Error("Escolha um tipo válido.");
      const yearText = draft.year.trim();
      const year = yearText ? Number(yearText) : null;
      if (yearText && (!/^\d{4}$/.test(yearText) || !Number.isInteger(year) || year! < educationLimits.minYear || year! > educationLimits.maxYear)) throw new Error(`Informe um ano inteiro entre ${educationLimits.minYear} e ${educationLimits.maxYear}, ou deixe o campo vazio.`);
      const logo_url = draft.logo_url.trim();
      const certificate_url = draft.certificate_url.trim();
      if ((logo_url && !safeEducationUrl(logo_url)) || (certificate_url && !safeEducationUrl(certificate_url))) throw new Error("Informe uma URL com http:// ou https://, sem credenciais, ou deixe o campo vazio.");
      const payload = { kind: draft.kind, title, institution, description, year, logo_url, certificate_url, is_published: draft.is_published };
      const result = editor.id
        ? await supabase.from("education").update(payload).eq("id", editor.id).select("*").single()
        : await supabase.from("education").insert(payload).select("*").single();
      if (result.error) throw result.error;
      if (!isEducation(result.data) || (editor.id && result.data.id !== editor.id) || result.data.is_published !== payload.is_published) throw new Error("O banco não confirmou a formação salva. Tente novamente.");
      if (!mounted.current) return;
      const saved = result.data;
      setEducation(current => editor.id ? current.map(item => item.id === saved.id ? saved : item) : [...current, saved]);
      setEditor(null);
      notify("Formação salva.");
    });
  }
  function toggle(item: Education) {
    void run(async () => {
      if (!supabase) throw new Error("O Supabase não está configurado.");
      const result = await supabase.from("education").update({ is_published: !item.is_published }).eq("id", item.id).select("*").single();
      if (result.error) throw result.error;
      if (!isEducation(result.data) || result.data.id !== item.id || result.data.is_published !== !item.is_published) throw new Error("O banco não confirmou a visibilidade da formação.");
      const saved = result.data;
      if (!mounted.current) return;
      setEducation(current => current.map(row => row.id === saved.id ? saved : row));
      notify(saved.is_published ? "Formação exibida no site." : "Formação ocultada do site.");
    });
  }
  function remove(item: Education) {
    if (lock.current || !window.confirm(`Excluir ${item.title}? Essa ação não pode ser desfeita. Os arquivos enviados continuarão públicos por link.`)) return;
    void run(async () => {
      if (!supabase) throw new Error("O Supabase não está configurado.");
      const result = await supabase.from("education").delete().eq("id", item.id).select("id").single();
      if (result.error) throw result.error;
      if (result.data?.id !== item.id) throw new Error("O banco não confirmou a exclusão da formação.");
      if (!mounted.current) return;
      setEducation(current => current.filter(row => row.id !== item.id));
      notify("Formação excluída.");
    });
  }
  function upload(file: File, target: "logo_url" | "certificate_url") {
    void run(async () => {
      if (!supabase) throw new Error("O Supabase não está configurado.");
      const isLogo = target === "logo_url";
      const extensions = isLogo ? imageExtensions : certificateExtensions;
      if (!Object.hasOwn(extensions, file.type)) throw new Error(isLogo ? "Escolha uma imagem PNG, JPG, WebP ou SVG." : "Escolha um certificado PDF, PNG, JPG ou WebP.");
      if (file.size > 5 * 1024 * 1024) throw new Error("O arquivo deve ter no máximo 5 MB.");
      const path = `education/${isLogo ? "logos" : "certificates"}/${crypto.randomUUID()}.${extensions[file.type]}`;
      const bucket = supabase.storage.from("profile-assets");
      const result = await bucket.upload(path, file, { contentType: file.type });
      if (result.error) throw result.error;
      if (result.data?.path !== path || !result.data.id || result.data.fullPath !== `profile-assets/${path}`) throw new Error("O envio do arquivo não foi confirmado. Tente novamente.");
      const url = bucket.getPublicUrl(result.data.path).data.publicUrl;
      if (!safeEducationUrl(url)) throw new Error("O endereço público do arquivo não foi confirmado.");
      if (!mounted.current) return;
      setDraft(current => ({ ...current, [target]: url }));
      notify("Arquivo carregado. Salve para aplicar a alteração.");
    });
  }

  return <section className="admin-panel education-manager" aria-label="Gerenciar formação" aria-busy={busy || status === "loading"}>
    <div className="panel-heading">
      <div><p className="admin-kicker">{status === "ready" ? `${education.length} cadastrados` : "Formação"}</p><h2>Formação e certificações</h2></div>
      <button type="button" className="icon-button" aria-label="Nova formação" disabled={busy || status !== "ready"} onClick={() => open()}><Plus /></button>
    </div>
    <p className="panel-description">Cadastre seus cursos, certificados e instituições. Exibir ou Ocultar salva a visibilidade imediatamente.</p>
    {status === "loading" && <p role="status">Carregando formação…</p>}
    {status === "error" && <div className="education-load-error" role="alert"><p>{loadError}</p><p>O cadastro está bloqueado até a consulta funcionar, para preservar os dados existentes.</p><button type="button" className="admin-secondary" onClick={() => { if (!lock.current) setRetry(value => value + 1); }}><LoaderCircle /> Tentar novamente</button></div>}
    {status === "ready" && <ul className="education-admin-list" aria-label="Formações cadastradas" role="list">
      {education.map(item => <li className="education-admin-item" key={item.id}>
        <div className="education-admin-leading"><div className="education-admin-logo">{safeEducationUrl(item.logo_url) ? <img src={safeEducationUrl(item.logo_url)!} alt={`Brasão de ${item.institution}`} /> : <GraduationCap aria-hidden="true" />}</div><div className="education-admin-copy"><strong>{item.title}</strong><span>{item.institution}</span><small>{item.kind === "certification" ? "Certificação" : "Formação"}{item.year !== null ? ` · ${item.year}` : ""} · {item.is_published ? "Exibido no site" : "Oculto do site"}</small></div></div>
        <div className="item-actions education-actions">
          <button type="button" className="visibility-toggle" disabled={busy} aria-label={`${item.is_published ? "Ocultar" : "Exibir"} ${item.title}`} onClick={() => toggle(item)}>{item.is_published ? <Eye /> : <EyeOff />}<span>{item.is_published ? "Ocultar" : "Exibir"}</span></button>
          <button type="button" disabled={busy} aria-label={`Editar ${item.title}`} onClick={() => open(item)}><Pencil /></button>
          <button type="button" disabled={busy} aria-label={`Excluir ${item.title}`} onClick={() => remove(item)}><Trash2 /></button>
        </div>
      </li>)}
      {!education.length && <li className="empty-state">Nenhuma formação cadastrada. Use o botão + para adicionar.</li>}
    </ul>}
    {editor && <Modal title={editor.id ? "Editar formação" : "Nova formação"} close={close} busy={busy}>
      <form className="admin-form education-form" noValidate onSubmit={event => { event.preventDefault(); save(); }}>
        <fieldset disabled={busy}>
          <Field name="category" label="Tipo"><select value={draft.kind} onChange={event => setDraft(current => ({ ...current, kind: event.target.value as Draft["kind"] }))}><option value="education">Formação</option><option value="certification">Certificação</option></select></Field>
          <Field name="title" label="Curso ou certificado"><input value={draft.title} required maxLength={educationLimits.title} onChange={event => setDraft(current => ({ ...current, title: event.target.value }))} /></Field>
          <Field name="institution" label="Instituição"><input value={draft.institution} required maxLength={educationLimits.institution} onChange={event => setDraft(current => ({ ...current, institution: event.target.value }))} /></Field>
          <Field name="year" label="Ano (opcional)"><input type="text" inputMode="numeric" placeholder="Ex.: 2026" value={draft.year} onChange={event => setDraft(current => ({ ...current, year: event.target.value }))} /></Field>
          <Field name="description" label="Descrição (opcional)"><textarea value={draft.description} maxLength={educationLimits.description} onChange={event => setDraft(current => ({ ...current, description: event.target.value }))} /></Field>
          <p className="education-file-warning" id={fileHelp}>Os arquivos enviados são públicos por link. Não envie documentos com dados pessoais sensíveis. Ocultar ou excluir o registro não torna os arquivos privados e não os exclui do armazenamento.</p>
          <ImageUpload label="Brasão da instituição" url={safeEducationUrl(draft.logo_url) ?? undefined} onUpload={file => upload(file, "logo_url")} onRemove={() => { if (!lock.current) setDraft(current => ({ ...current, logo_url: "" })); }} />
          <p className="education-upload-help">Brasão: PNG, JPG, WebP ou SVG, até 5 MB. A imagem mantém suas proporções. Salve para aplicar o envio ou a remoção.</p>
          <Field name="website" label="URL do certificado (opcional)"><input type="url" inputMode="url" maxLength={educationLimits.url} placeholder="https://" value={draft.certificate_url} onChange={event => setDraft(current => ({ ...current, certificate_url: event.target.value }))} /></Field>
          <div className="education-certificate-upload">
            <label className="file-button"><FileUp /> Enviar certificado<input type="file" aria-describedby={fileHelp} accept="application/pdf,image/png,image/jpeg,image/webp" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) upload(file, "certificate_url"); }} /></label>
            {certificate && <a href={certificate} target="_blank" rel="noopener noreferrer">Ver arquivo</a>}
            {draft.certificate_url && <button type="button" className="admin-secondary" onClick={() => { if (!lock.current) setDraft(current => ({ ...current, certificate_url: "" })); }}><Trash2 /> Remover certificado</button>}
          </div>
          <p className="education-upload-help">Certificado: PDF, PNG, JPG ou WebP, até 5 MB. Enviar ou remover altera somente o rascunho; salve para aplicar.</p>
          <div className="visibility-control"><button type="button" className="visibility-switch" role="switch" aria-label="Exibir formação no site" aria-checked={draft.is_published} aria-describedby={visibilityHelp} onClick={() => setDraft(current => ({ ...current, is_published: !current.is_published }))}><span>{draft.is_published ? <Check /> : <X />}</span></button><div><strong>{draft.is_published ? "Exibido no site" : "Oculto do site"}</strong><p id={visibilityHelp}>Mostra ou oculta este registro na seção pública. A alteração será aplicada ao salvar. Arquivos enviados continuam públicos por link mesmo com o registro oculto.</p></div></div>
          <div className="education-form-actions"><button type="button" className="admin-secondary" onClick={close}>Cancelar</button><button type="submit" className="admin-primary">{busy ? <LoaderCircle /> : <Check />} Salvar alterações</button></div>
        </fieldset>
      </form>
    </Modal>}
  </section>;
}
