import { useEffect, useId, useRef, useState } from "react";
import { Building2, Check, Eye, EyeOff, LoaderCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import type { AdminUi } from "./AdminUi";
import { safeClientWebsite, type Client } from "./ClientsSection";
import "./ClientManager.css";

type Draft = Pick<Client, "name" | "description" | "website" | "logo_url" | "is_published"> & { allow_click: boolean };
const emptyDraft: Draft = { name: "", description: "", website: "", logo_url: "", is_published: true, allow_click: false };
const messageOf = (error: unknown) => error && typeof error === "object" && "message" in error
  ? String(error.message) : "Não foi possível concluir a operação. Tente novamente.";
const unavailable = (error: unknown) => {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  return ["PGRST205", "42P01"].includes(code);
};

export function ClientManager({ ui, notify }: { ui: AdminUi; notify: (message: string, error?: boolean) => void }) {
  const { Field, Modal, ImageUpload } = ui;
  const [clients, setClients] = useState<Client[]>([]);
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
  const clickHelp = useId();

  // Disabling a focused form control can send focus to body. Restore it once
  // the controls are enabled again so the shared modal keeps handling Escape.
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
        const result = await supabase.from("clients").select("*").order("created_at").order("id");
        if (result.error) throw result.error;
        if (!Array.isArray(result.data)) throw new Error("A consulta não confirmou os clientes cadastrados.");
        if (active) { setClients(result.data as Client[]); setStatus("ready"); }
      } catch (error) {
        if (active) {
          setStatus("error");
          setLoadError(unavailable(error)
            ? "A tabela de clientes ainda não está disponível. A estrutura de clientes precisa estar instalada no banco antes de cadastrar."
            : `Não foi possível carregar os clientes. ${messageOf(error)}`);
        }
      } finally {
        if (active) lock.current = false;
      }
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

  function open(client?: Client) {
    if (lock.current || status !== "ready") return;
    setDraft(client ? {
      name: client.name ?? "", description: client.description ?? "", website: client.website ?? "",
      logo_url: client.logo_url ?? "", is_published: client.is_published,
      allow_click: client.allow_click === true,
    } : { ...emptyDraft });
    setEditor(client ? { id: client.id } : {});
  }
  function close() { if (!lock.current) setEditor(null); }
  function save() {
    if (!editor) return;
    void run(async () => {
      if (!supabase) throw new Error("O Supabase não está configurado.");
      const name = draft.name.trim();
      if (!name) throw new Error("Informe o nome do cliente.");
      const website = draft.website.trim();
      if (website && !safeClientWebsite(website)) throw new Error("Informe um website com http:// ou https://, ou deixe o campo vazio.");
      const payload = { ...draft, name, website, description: draft.description.trim() };
      const result = editor.id
        ? await supabase.from("clients").update(payload).eq("id", editor.id).select("*").single()
        : await supabase.from("clients").insert(payload).select("*").single();
      if (result.error) throw result.error;
      if (!result.data?.id || (editor.id && result.data.id !== editor.id)) throw new Error("O banco não confirmou o cliente salvo. Tente novamente.");
      if (result.data.allow_click !== payload.allow_click) throw new Error("O banco não confirmou a permissão de abrir o site do cliente. Tente novamente.");
      if (!mounted.current) return;
      const saved = result.data as Client;
      setClients(current => editor.id ? current.map(client => client.id === saved.id ? saved : client) : [...current, saved]);
      setEditor(null);
      notify("Cliente salvo.");
    });
  }
  function toggle(client: Client) {
    void run(async () => {
      if (!supabase) throw new Error("O Supabase não está configurado.");
      const result = await supabase.from("clients").update({ is_published: !client.is_published }).eq("id", client.id).select("*").single();
      if (result.error) throw result.error;
      if (result.data?.id !== client.id || result.data.is_published !== !client.is_published) throw new Error("O banco não confirmou a visibilidade do cliente.");
      if (!mounted.current) return;
      setClients(current => current.map(item => item.id === client.id ? result.data as Client : item));
      notify(result.data.is_published ? "Cliente exibido no site." : "Cliente ocultado do site.");
    });
  }
  function remove(client: Client) {
    if (lock.current || !window.confirm(`Excluir ${client.name}? Essa ação não pode ser desfeita.`)) return;
    void run(async () => {
      if (!supabase) throw new Error("O Supabase não está configurado.");
      const result = await supabase.from("clients").delete().eq("id", client.id).select("id").single();
      if (result.error) throw result.error;
      if (result.data?.id !== client.id) throw new Error("O banco não confirmou a exclusão do cliente.");
      if (!mounted.current) return;
      setClients(current => current.filter(item => item.id !== client.id));
      notify("Cliente excluído.");
    });
  }
  function upload(file: File) {
    void run(async () => {
      if (!supabase) throw new Error("O Supabase não está configurado.");
      const extensions: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };
      if (!Object.hasOwn(extensions, file.type)) throw new Error("Escolha uma imagem PNG, JPG, WebP ou SVG.");
      if (file.size > 5 * 1024 * 1024) throw new Error("A imagem deve ter no máximo 5 MB.");
      const result = await supabase.storage.from("profile-assets").upload(`clients/${crypto.randomUUID()}.${extensions[file.type]}`, file, { contentType: file.type });
      if (result.error) throw result.error;
      if (!result.data?.path) throw new Error("O envio da imagem não foi confirmado. Tente novamente.");
      const url = supabase.storage.from("profile-assets").getPublicUrl(result.data.path).data.publicUrl;
      if (!mounted.current) return;
      setDraft(current => ({ ...current, logo_url: url }));
      notify("Imagem carregada. Salve para aplicar a alteração.");
    });
  }

  return (
    <section className="admin-panel client-manager" aria-label="Gerenciar clientes" aria-busy={busy || status === "loading"}>
      <div className="panel-heading">
        <div><p className="admin-kicker">{status === "ready" ? `${clients.length} cadastrados` : "Clientes"}</p><h2>Seus clientes</h2></div>
        <button type="button" className="icon-button" aria-label="Novo cliente" disabled={busy || status !== "ready"} onClick={() => open()}><Plus /></button>
      </div>
      <p className="panel-description">Cadastre os clientes que confiaram em nossas soluções. Exibir ou Ocultar salva a visibilidade imediatamente.</p>
      {status === "loading" && <p role="status">Carregando clientes…</p>}
      {status === "error" && <div className="client-load-error" role="alert"><p>{loadError}</p><p>O cadastro está bloqueado até a consulta funcionar, para preservar os dados existentes.</p><button type="button" className="admin-secondary" onClick={() => { if (!lock.current) setRetry(value => value + 1); }}><LoaderCircle /> Tentar novamente</button></div>}
      {status === "ready" && <ul className="client-admin-list" aria-label="Clientes cadastrados" role="list">
        {clients.map(client => <li className="client-admin-item" key={client.id}>
          <div className="client-admin-leading"><div className="client-admin-logo">{client.logo_url ? <img src={client.logo_url} alt={`Logo de ${client.name}`} /> : <Building2 aria-hidden="true" />}</div><div className="client-admin-copy"><strong>{client.name}</strong><small>{client.is_published ? "Exibido no site" : "Oculto do site"}</small></div></div>
          <div className="item-actions client-actions">
            <button type="button" className="visibility-toggle" disabled={busy} aria-label={`${client.is_published ? "Ocultar" : "Exibir"} ${client.name}`} onClick={() => toggle(client)}>{client.is_published ? <Eye /> : <EyeOff />}<span>{client.is_published ? "Ocultar" : "Exibir"}</span></button>
            <button type="button" disabled={busy} aria-label={`Editar ${client.name}`} onClick={() => open(client)}><Pencil /></button>
            <button type="button" disabled={busy} aria-label={`Excluir ${client.name}`} onClick={() => remove(client)}><Trash2 /></button>
          </div>
        </li>)}
        {!clients.length && <li className="empty-state">Nenhum cliente cadastrado. Use o botão + para adicionar.</li>}
      </ul>}
      {editor && <Modal title={editor.id ? "Editar cliente" : "Novo cliente"} close={close} busy={busy}>
        <form className="admin-form client-form" noValidate onSubmit={event => { event.preventDefault(); save(); }}>
          <fieldset disabled={busy}>
            <Field name="name" label="Nome"><input value={draft.name} required onChange={event => setDraft(current => ({ ...current, name: event.target.value }))} /></Field>
            <Field name="description" label="Descrição"><textarea value={draft.description} onChange={event => setDraft(current => ({ ...current, description: event.target.value }))} /></Field>
            <Field name="website" label="Website"><input type="url" inputMode="url" placeholder="https://" value={draft.website} onChange={event => setDraft(current => ({ ...current, website: event.target.value }))} /></Field>
            <div className="visibility-control client-click-control"><button type="button" className="visibility-switch" role="switch" aria-label="Permitir abrir o site do cliente" aria-checked={draft.allow_click} aria-describedby={clickHelp} onClick={() => setDraft(current => ({ ...current, allow_click: !current.allow_click }))}><span>{draft.allow_click ? <Check /> : <X />}</span></button><div><strong>Permitir abrir o site do cliente</strong><p id={clickHelp}>{draft.allow_click ? "Ativado: a logo abre o website em uma nova aba, se houver um endereço válido." : "Desativado: a logo não abre o website, mesmo com endereço cadastrado."} A alteração será aplicada ao salvar.</p></div></div>
            <ImageUpload label="Logo do cliente" url={draft.logo_url} onUpload={upload} onRemove={() => { if (!lock.current) setDraft(current => ({ ...current, logo_url: "" })); }} />
            <p className="client-upload-help">PNG, JPG, WebP ou SVG, até 5 MB. A logo mantém suas proporções e transparência. Salve para aplicar o envio ou a remoção.</p>
            <div className="visibility-control"><button type="button" className="visibility-switch" role="switch" aria-label="Exibir cliente no site" aria-checked={draft.is_published} aria-describedby={visibilityHelp} onClick={() => setDraft(current => ({ ...current, is_published: !current.is_published }))}><span>{draft.is_published ? <Check /> : <X />}</span></button><div><strong>{draft.is_published ? "Exibido no site" : "Oculto do site"}</strong><p id={visibilityHelp}>Mostra ou oculta este cliente na seção pública. A alteração será aplicada ao salvar.</p></div></div>
            <div className="client-form-actions"><button type="button" className="admin-secondary" onClick={close}>Cancelar</button><button type="submit" className="admin-primary">{busy ? <LoaderCircle /> : <Check />} Salvar alterações</button></div>
          </fieldset>
        </form>
      </Modal>}
    </section>
  );
}
