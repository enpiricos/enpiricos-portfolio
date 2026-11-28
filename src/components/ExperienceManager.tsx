import { useEffect, useRef, useState, type FormEvent } from "react";
import { BriefcaseBusiness, Check, Pencil, Plus, RotateCw, Trash2, X } from "lucide-react";
import type { AdminUi } from "./AdminUi";
import type { Experience } from "./ExperienceSection";
import { supabase } from "../lib/supabase";
import { dateDay, formatExperienceDate, utcToday } from "../lib/experienceDuration";
import "./ExperienceManager.css";

type Draft = { company: string; role: string; description: string; start_date: string; end_date: string; current: boolean; is_published: boolean };
const emptyDraft = (): Draft => ({ company: "", role: "", description: "", start_date: "", end_date: "", current: true, is_published: true });
const order = (rows: Experience[]) => [...rows].sort((a, b) => b.start_date.localeCompare(a.start_date) || a.id.localeCompare(b.id));
const errorMessage = (error: unknown) => error && typeof error === "object" && "message" in error ? String(error.message) : "Não foi possível concluir a operação. Tente novamente.";
const missingTable = (error: unknown) => error && typeof error === "object" && "code" in error && ["42P01", "PGRST205"].includes(String(error.code));

export function ExperienceManager({ ui, notify }: { ui: AdminUi; notify: (message: string, error?: boolean) => void }) {
  const { Field, Modal } = ui;
  const [rows, setRows] = useState<Experience[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const operationFocus = useRef<HTMLElement | null>(null);
  const requestVersion = useRef(0);
  const [editor, setEditor] = useState<{ id: string | null } | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const today = utcToday();

  async function load() {
    const version = ++requestVersion.current;
    setLoading(true);
    setLoadError("");
    try {
      if (!supabase) throw new Error("Conexão com o banco não configurada.");
      const { data, error } = await supabase.from("experiences").select("*").order("start_date", { ascending: false }).order("id", { ascending: true });
      if (error) throw error;
      if (!data) throw new Error("O banco não confirmou a leitura das experiências.");
      if (version === requestVersion.current) setRows(order(data as Experience[]));
    } catch (error) {
      if (version === requestVersion.current) {
        const message = missingTable(error)
          ? "A tabela de experiências ainda não está disponível. A configuração de experiências precisa ser aplicada ao banco antes de cadastrar. Depois, tente carregar novamente."
          : `Não foi possível carregar as experiências. ${errorMessage(error)}`;
        setLoadError(message);
        notify(message, true);
      }
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    return () => { requestVersion.current += 1; };
    // The tab owns its query; parent toast/render changes must not reload it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!busy) {
      const target = operationFocus.current;
      operationFocus.current = null;
      if (target?.isConnected) target.focus({ preventScroll: true });
    }
  }, [busy]);

  function open(item?: Experience) {
    if (busyRef.current || loading || loadError) return;
    setDraft(item ? { company: item.company, role: item.role, description: item.description ?? "", start_date: item.start_date, end_date: item.end_date ?? "", current: item.end_date === null, is_published: item.is_published } : emptyDraft());
    setEditor({ id: item?.id ?? null });
  }
  const close = () => { if (!busyRef.current) setEditor(null); };
  const change = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(previous => ({ ...previous, [key]: value }));
  function begin() {
    if (busyRef.current || loading || loadError) return false;
    operationFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    busyRef.current = true;
    setBusy(true);
    return true;
  }
  function finish() { busyRef.current = false; setBusy(false); }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor || busyRef.current) return;
    const start = dateDay(draft.start_date);
    const end = dateDay(draft.end_date);
    const now = dateDay(utcToday())!;
    if (!draft.company.trim() || !draft.role.trim()) return notify("Informe a empresa e o cargo.", true);
    if (start === null || start > now) return notify("Informe uma data de início válida, até hoje.", true);
    if (!draft.current && (end === null || end > now || end < start)) return notify("Informe uma data de término válida, entre o início e hoje.", true);
    if (!begin()) return;
    const payload = { company: draft.company.trim(), role: draft.role.trim(), description: draft.description, start_date: draft.start_date, end_date: draft.current ? null : draft.end_date, is_published: draft.is_published };
    try {
      if (!supabase) throw new Error("Conexão com o banco não configurada.");
      const result = editor.id
        ? await supabase.from("experiences").update(payload).eq("id", editor.id).select("*").single()
        : await supabase.from("experiences").insert(payload).select("*").single();
      if (result.error) throw result.error;
      const saved = result.data as Experience | null;
      if (!saved?.id || (editor.id && saved.id !== editor.id)) throw new Error("O banco não confirmou o registro salvo. O rascunho foi preservado.");
      setRows(previous => order([...previous.filter(item => item.id !== saved.id), saved]));
      setEditor(null);
      notify("Experiência salva com sucesso.");
    } catch (error) { notify(`Não foi possível salvar a experiência. ${errorMessage(error)}`, true); }
    finally { finish(); }
  }

  async function toggle(item: Experience) {
    if (!begin()) return;
    try {
      if (!supabase) throw new Error("Conexão com o banco não configurada.");
      const { data, error } = await supabase.from("experiences").update({ is_published: !item.is_published }).eq("id", item.id).select("*").single();
      if (error) throw error;
      if (!data || data.id !== item.id || data.is_published !== !item.is_published) throw new Error("O banco não confirmou a alteração de visibilidade.");
      setRows(previous => order(previous.map(row => row.id === item.id ? data as Experience : row)));
      notify(data.is_published ? "Experiência exibida no site." : "Experiência ocultada do site.");
    } catch (error) { notify(errorMessage(error), true); }
    finally { finish(); }
  }

  async function remove(item: Experience) {
    if (busyRef.current || !window.confirm(`Excluir a experiência ${item.role} em ${item.company}? Essa ação não pode ser desfeita.`)) return;
    if (!begin()) return;
    try {
      if (!supabase) throw new Error("Conexão com o banco não configurada.");
      const { data, error } = await supabase.from("experiences").delete().eq("id", item.id).select("id");
      if (error) throw error;
      if (!data || data.length !== 1 || data[0].id !== item.id) throw new Error("O banco não confirmou a exclusão. Recarregue a aba e tente novamente.");
      setRows(previous => previous.filter(row => row.id !== item.id));
      notify("Experiência excluída.");
    } catch (error) { notify(errorMessage(error), true); }
    finally { finish(); }
  }

  return (
    <section className="admin-panel experience-manager" aria-label="Gerenciar experiências">
      <div className="panel-heading experience-manager-heading">
        <div><h2>Experiências</h2><p>Cadastre sua trajetória profissional. Ocultar esconde o cartão completo, mas mantém o tempo total. Quando todas estiverem ocultas, o site mostra uma timeline horizontal com os anos e até 220 caracteres da descrição. Excluir remove também o período do cálculo.</p></div>
        <button className="admin-primary" type="button" disabled={loading || !!loadError || busy} onClick={() => open()}><Plus aria-hidden="true" /> Nova experiência</button>
      </div>
      {loading ? <p role="status">Carregando experiências…</p> : loadError ? (
        <div className="experience-load-error" role="alert"><p>{loadError}</p><button type="button" className="admin-secondary" onClick={() => void load()}><RotateCw aria-hidden="true" /> Tentar novamente</button></div>
      ) : rows.length === 0 ? <p className="experience-empty">Nenhuma experiência cadastrada. Adicione seu primeiro período profissional.</p> : (
        <ul className="experience-admin-list" aria-label="Experiências cadastradas">
          {rows.map(item => (
            <li className="experience-admin-row" key={item.id}>
              <BriefcaseBusiness className="experience-admin-icon" aria-hidden="true" />
              <div className="experience-admin-summary"><h3>{item.role}</h3><p>{item.company}</p><p>{formatExperienceDate(item.start_date)} — {item.end_date === null ? "Atual" : formatExperienceDate(item.end_date)}</p></div>
              <div className="experience-admin-actions">
                <button type="button" role="switch" aria-checked={item.is_published} aria-label={`Exibir ${item.role} em ${item.company} no site`} disabled={busy} className="experience-list-visibility" onClick={() => void toggle(item)}><span aria-hidden="true">{item.is_published ? <Check /> : <X />}</span>{item.is_published ? "Exibido no site" : "Oculto do site"}</button>
                <button className="admin-secondary" type="button" aria-label={`Editar ${item.role} em ${item.company}`} disabled={busy} onClick={() => open(item)}><Pencil aria-hidden="true" /> Editar</button>
                <button className="admin-secondary" type="button" aria-label={`Excluir ${item.role} em ${item.company}`} disabled={busy} onClick={() => void remove(item)}><Trash2 aria-hidden="true" /> Excluir</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editor && <Modal title={editor.id ? "Editar experiência" : "Nova experiência"} close={close} busy={busy}>
        <form className="admin-form experience-form" onSubmit={save} noValidate>
          <fieldset disabled={busy}>
            <Field name="company" label="Empresa"><input name="company" required value={draft.company} onChange={e => change("company", e.target.value)} /></Field>
            <Field name="role" label="Cargo"><input name="role" required value={draft.role} onChange={e => change("role", e.target.value)} /></Field>
            <Field name="description" label="Descrição"><textarea name="description" rows={4} placeholder="Descreva sua atuação e principais entregas. O site mostra um resumo e permite abrir o texto completo." value={draft.description} onChange={e => change("description", e.target.value)} /></Field>
            <Field name="start_date" label="Data de início"><input type="date" name="start_date" required max={today} value={draft.start_date} onChange={e => change("start_date", e.target.value)} /></Field>
            <div className="experience-form-toggle"><button type="button" role="switch" aria-checked={draft.current} aria-label="Trabalho atual" onClick={() => change("current", !draft.current)}><span aria-hidden="true">{draft.current ? <Check /> : <X />}</span>Trabalho atual</button><p>Quando ativo, o período vai até hoje e não exige data de término.</p></div>
            {!draft.current && <Field name="end_date" label="Data de término"><input type="date" name="end_date" required min={draft.start_date || undefined} max={today} value={draft.end_date} onChange={e => change("end_date", e.target.value)} /></Field>}
            <div className="experience-form-toggle"><button type="button" role="switch" aria-checked={draft.is_published} aria-label="Exibir experiência no site" onClick={() => change("is_published", !draft.is_published)}><span aria-hidden="true">{draft.is_published ? <Check /> : <X />}</span>{draft.is_published ? "Exibido no site" : "Oculto do site"}</button><p>Controla o cartão completo. Mesmo oculta, conta no tempo total; se todas estiverem ocultas, os anos e o resumo da descrição aparecem na timeline. Aplicado ao salvar.</p></div>
          </fieldset>
          <div className="experience-form-actions"><button type="button" className="admin-secondary" disabled={busy} onClick={close}>Cancelar</button><button type="submit" className="admin-primary" disabled={busy}>{busy ? "Salvando…" : "Salvar experiência"}</button></div>
        </form>
      </Modal>}
    </section>
  );
}
