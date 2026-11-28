import { useEffect, useRef, useState } from "react";
import { Check, Eye, EyeOff, LoaderCircle, Plus, Save, Trash2, X } from "lucide-react";
import type { AdminUi } from "./AdminUi";
import { SortableList } from "./SortableList";
import { supabase } from "../lib/supabase";
import { processIcons, processStepLimits, resolveProcessSteps, type ProcessStep } from "../lib/processSteps";
import "./ProcessManager.css";

type Draft = { process_title: string; process_text: string; process_steps: ProcessStep[] };
const columns = "process_title,process_text,process_steps";
const messageOf = (error: unknown) => error && typeof error === "object" && "message" in error
  ? String(error.message) : "Tente novamente.";

export function ProcessManager({ ui, notify }: { ui: AdminUi; notify: (message: string, error?: boolean) => void }) {
  const { Field } = ui;
  const [draft, setDraft] = useState<Draft>({ process_title: "", process_text: "", process_steps: [] });
  const [saved, setSaved] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const lock = useRef(true);
  const mounted = useRef(false);
  const operationFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (busy) return;
    const previous = operationFocus.current;
    operationFocus.current = null;
    if (previous?.isConnected && document.activeElement === document.body) previous.focus();
  }, [busy]);

  useEffect(() => {
    let active = true;
    lock.current = true;
    setStatus("loading");
    void (async () => {
      try {
        if (!supabase) throw new Error("O Supabase não está configurado.");
        const { data, error } = await supabase.from("site_content").select(columns).eq("id", "main").single();
        if (error) throw error;
        if (!data || typeof data.process_title !== "string" || typeof data.process_text !== "string"
          || !Object.hasOwn(data, "process_steps") || (data.process_steps !== null && !Array.isArray(data.process_steps))) {
          throw new Error("A consulta não confirmou os processos cadastrados.");
        }
        const next: Draft = { process_title: data.process_title, process_text: data.process_text, process_steps: resolveProcessSteps(data.process_steps) };
        if (active) { setDraft(next); setSaved(JSON.stringify(next)); setStatus("ready"); }
      } catch (error) {
        if (active) { setLoadError(`Não foi possível carregar os processos. ${messageOf(error)}`); setStatus("error"); }
      } finally { if (active) lock.current = false; }
    })();
    return () => { active = false; };
  }, [retry]);

  function editStep(id: string, patch: Partial<Omit<ProcessStep, "id">>) {
    if (lock.current || status !== "ready") return;
    setDraft(current => ({ ...current, process_steps: current.process_steps.map(step => step.id === id ? { ...step, ...patch } : step) }));
  }

  function addStep() {
    if (lock.current || status !== "ready") return;
    setDraft(current => current.process_steps.length >= processStepLimits.count ? current : {
      ...current, process_steps: [...current.process_steps, { id: crypto.randomUUID(), title: "Nova etapa", text: "", delivery: "", icon: "search", is_published: true }],
    });
  }

  async function save() {
    if (lock.current || status !== "ready") return;
    if (!draft.process_title.trim()) return notify("Informe o título dos processos.", true);
    if (draft.process_title.length > 160 || draft.process_text.length > 4000) return notify("Revise os limites do título e da introdução.", true);
    const normalized = resolveProcessSteps(draft.process_steps);
    if (normalized.length !== draft.process_steps.length || draft.process_steps.length > processStepLimits.count) {
      return notify("Revise as etapas: cada título deve ser preenchido e os campos devem respeitar os limites indicados.", true);
    }
    lock.current = true;
    operationFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setBusy(true);
    try {
      if (!supabase) throw new Error("O Supabase não está configurado.");
      const payload: Draft = { process_title: draft.process_title, process_text: draft.process_text, process_steps: normalized };
      const { data, error } = await supabase.from("site_content").update(payload).eq("id", "main").select(columns).single();
      if (error) throw error;
      if (!data || data.process_title !== payload.process_title || data.process_text !== payload.process_text
        || !Array.isArray(data.process_steps) || data.process_steps.length !== payload.process_steps.length
        || JSON.stringify(resolveProcessSteps(data.process_steps)) !== JSON.stringify(payload.process_steps)) {
        throw new Error("O banco não confirmou os processos salvos. Tente novamente.");
      }
      if (mounted.current) {
        setDraft(payload);
        setSaved(JSON.stringify(payload));
        notify("Processos salvos.");
      }
    } catch (error) {
      if (mounted.current) notify(`Não foi possível salvar os processos. ${messageOf(error)}`, true);
    } finally { lock.current = false; if (mounted.current) setBusy(false); }
  }

  const dirty = saved !== JSON.stringify(draft);
  useEffect(() => {
    if (status !== "ready" || !dirty) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [dirty, status]);

  return <section className="admin-panel process-manager" aria-label="Gerenciar processos" aria-busy={busy || status === "loading"}>
    <div className="panel-heading"><div><p className="admin-kicker">Processos</p><h2>Seu processo de trabalho</h2></div></div>
    <p className="panel-description">Edite o título, a introdução e cada etapa. Arraste pela alça para ordenar. Todas as alterações, incluindo remoções e visibilidade, só entram no site ao salvar.</p>
    {status === "loading" && <p role="status">Carregando processos…</p>}
    {status === "error" && <div className="process-load-error" role="alert"><p>{loadError}</p><p>A edição está bloqueada até carregar os dados existentes.</p><button type="button" className="admin-secondary" onClick={() => { if (!lock.current) setRetry(value => value + 1); }}><LoaderCircle /> Tentar novamente</button></div>}
    {status === "ready" && <form className="admin-form process-form" noValidate onSubmit={event => { event.preventDefault(); void save(); }}>
      <fieldset disabled={busy}>
        <legend className="process-sr-only">Conteúdo dos processos</legend>
        <Field name="process_title" label="Título dos processos"><input name="process_title" value={draft.process_title} maxLength={160} required onChange={event => setDraft(current => ({ ...current, process_title: event.target.value }))} /></Field>
        <Field name="process_text" label="Introdução dos processos"><textarea name="process_text" value={draft.process_text} maxLength={4000} rows={3} onChange={event => setDraft(current => ({ ...current, process_text: event.target.value }))} /></Field>
        <div className="process-editor-heading"><h3>Etapas <span>({draft.process_steps.length}/{processStepLimits.count})</span></h3><button type="button" className="admin-secondary" disabled={busy || draft.process_steps.length >= processStepLimits.count} onClick={addStep}><Plus /> Adicionar etapa</button></div>
        {draft.process_steps.length === 0 && <p className="process-empty">Nenhuma etapa. Ao salvar assim, o site exibirá somente o título e a introdução.</p>}
        <SortableList items={draft.process_steps} label="Etapas dos processos" disabled={busy} className="process-editor-list"
          getLabel={step => step.title || "Etapa sem título"}
          onReorder={next => { if (!lock.current) setDraft(current => ({ ...current, process_steps: next })); }}
          renderItem={(step, handle) => {
            const selected = processIcons[step.icon as keyof typeof processIcons];
            const SelectedIcon = selected.Icon;
            return <div className="process-step-editor" role="group" aria-label={`Editar etapa ${step.title || "sem título"}`}>
              <div className="process-step-toolbar">{handle}<strong>{step.title || "Etapa sem título"}</strong><button type="button" className="admin-secondary process-remove" aria-label={`Remover etapa ${step.title || "sem título"}`} onClick={() => {
                if (!lock.current) setDraft(current => ({ ...current, process_steps: current.process_steps.filter(item => item.id !== step.id) }));
              }}><Trash2 /><span>Remover</span></button></div>
              <Field name="title" label="Título da etapa"><input value={step.title} maxLength={processStepLimits.title} required onChange={event => editStep(step.id, { title: event.target.value })} /></Field>
              <Field name="text" label="Texto da etapa"><textarea value={step.text} maxLength={processStepLimits.text} rows={3} onChange={event => editStep(step.id, { text: event.target.value })} /></Field>
              <Field name="delivery" label="Entrega da etapa"><textarea value={step.delivery} maxLength={processStepLimits.delivery} rows={2} onChange={event => editStep(step.id, { delivery: event.target.value })} /></Field>
              <details className="process-icon-picker"><summary><SelectedIcon aria-hidden="true" /> Ícone: {selected.label}</summary>
                <div className="process-icon-options" role="group" aria-label="Ícone da etapa">{Object.entries(processIcons).map(([value, { label, Icon }]) => <button type="button" key={value} aria-label={label} aria-pressed={step.icon === value} title={label} onClick={() => editStep(step.id, { icon: value })}><Icon aria-hidden="true" /><span>{label}</span></button>)}</div>
              </details>
              <div className="visibility-control"><button type="button" className="visibility-switch" role="switch" aria-label="Exibir etapa no site" aria-checked={step.is_published} onClick={() => editStep(step.id, { is_published: !step.is_published })}><span>{step.is_published ? <Check /> : <X />}</span></button><div><strong>{step.is_published ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />} {step.is_published ? "Visível no site" : "Oculta no site"}</strong><p>A visibilidade será aplicada ao salvar processos.</p></div></div>
            </div>;
          }} />
        <div className="process-save-bar"><p role="status">{busy ? "Salvando processos…" : dirty ? "Alterações ainda não salvas." : "Todas as alterações estão salvas."}</p><button type="submit" className="admin-primary" disabled={busy || !dirty}>{busy ? <LoaderCircle className="spin" /> : <Save />} Salvar processos</button></div>
      </fieldset>
    </form>}
  </section>;
}
