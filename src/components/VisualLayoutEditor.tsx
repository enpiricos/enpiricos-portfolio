import { useEffect, useRef, useState, type ReactNode } from "react";
import { orderProjects, resolveSiteOrder, type SectionId, type SiteOrder } from "../lib/siteOrder";
import { supabase } from "../lib/supabase";
import "./VisualLayoutEditor.css";

export type LayoutEditingControls = {
  order: SiteOrder;
  disabled: boolean;
  reorderSections: (ids: SectionId[]) => void;
  reorderProjects: (visibleIds: string[]) => void;
};

type Snapshot = { base: SiteOrder; draft: SiteOrder; rawBase: SiteOrder; projects: { id: string }[] };
type Toast = { id: number; message: string; error: boolean };
const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
const copy = (order: SiteOrder): SiteOrder => ({ sections_order: [...order.sections_order], projects_order: [...order.projects_order] });
// These columns are PostgreSQL text[]/uuid[], so PostgREST equality needs array literals.
const arrayLiteral = (ids: readonly string[]) => `{${ids.map(id => `"${id.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`).join(",")}}`;

function readOrder(row: Record<string, unknown> | null): SiteOrder {
  if (!row || row.id !== "main" || !Array.isArray(row.sections_order) || !Array.isArray(row.projects_order)
    || !row.sections_order.every(id => typeof id === "string") || !row.projects_order.every(id => typeof id === "string")) {
    throw new Error("Não foi possível carregar a ordem salva. Recarregue a edição e tente novamente.");
  }
  return { sections_order: [...row.sections_order] as SectionId[], projects_order: [...row.projects_order] };
}

export function VisualLayoutEditor({ settings, children }: {
  settings: SiteOrder;
  children: (controls: LayoutEditingControls | null) => ReactNode;
}) {
  const [requested, setRequested] = useState(() => new URLSearchParams(window.location.search).get("edit") === "layout");
  const [authorized, setAuthorized] = useState(false);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [order, setOrder] = useState(() => copy(settings));
  const [toast, setToast] = useState<Toast | null>(null);
  const [retry, setRetry] = useState(0);
  const snapshot = useRef<Snapshot | null>(null);
  const mounted = useRef(false);
  const pendingRef = useRef(false);
  const generation = useRef(0);
  const authorizedUser = useRef<string | null>(null);
  const checkingUser = useRef<string | null>(null);
  const toastId = useRef(0);
  const unloadWarning = useRef<((event: BeforeUnloadEvent) => void) | null>(null);
  const dirty = ready && snapshot.current !== null && !same(snapshot.current.base, order);
  const notify = (message: string, error = true) => {
    if (mounted.current) setToast({ id: ++toastId.current, message, error });
  };

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; generation.current++; authorizedUser.current = null; };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!requested || !supabase) return;
    const client = supabase;
    let live = true;
    let timer: number | undefined;
    const invalidate = () => {
      generation.current++;
      authorizedUser.current = null;
      checkingUser.current = null;
      snapshot.current = null;
      pendingRef.current = false;
      setAuthorized(false);
      setReady(false);
      setPending(false);
      setToast(null);
    };
    const load = async () => {
      invalidate();
      const version = generation.current;
      const current = () => live && mounted.current && generation.current === version;
      pendingRef.current = true;
      setPending(true);
      try {
        // A persisted session or the query string alone never grants editing.
        const validated = await client.auth.getUser();
        if (!current() || validated.error || !validated.data.user) return;
        const userId = validated.data.user.id;
        checkingUser.current = userId;
        const admin = await client.from("admin_users").select("user_id").eq("user_id", userId).maybeSingle();
        if (!current() || admin.error || admin.data?.user_id !== userId) return;
        authorizedUser.current = userId;
        setAuthorized(true);
        const [saved, projects] = await Promise.all([
          client.from("site_content").select("id,sections_order,projects_order").eq("id", "main").single(),
          client.from("projects").select("id").order("created_at", { ascending: true }).order("id", { ascending: true }),
        ]);
        if (!current()) return;
        if (saved.error) throw new Error(saved.error.message);
        if (projects.error) throw new Error(projects.error.message);
        const rawBase = readOrder(saved.data);
        if (!projects.data || projects.data.some(project => typeof project.id !== "string" || !project.id)) throw new Error("Não foi possível carregar todos os projetos.");
        const normalized = resolveSiteOrder(rawBase);
        normalized.projects_order = orderProjects(projects.data, normalized.projects_order).map(project => project.id);
        snapshot.current = { base: copy(normalized), draft: copy(normalized), rawBase, projects: projects.data };
        setOrder(copy(normalized));
        setReady(true);
      } catch (error) {
        if (current() && authorizedUser.current) notify(error instanceof Error ? error.message : "Falha ao carregar a edição.");
      } finally {
        if (current()) { pendingRef.current = false; setPending(false); }
      }
    };
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      if (!live || event === "INITIAL_SESSION") return;
      if (!session || (session.user.id !== (authorizedUser.current ?? checkingUser.current))) {
        invalidate();
        window.clearTimeout(timer);
        // Auth callbacks must return before making another SDK Auth request.
        if (session) timer = window.setTimeout(() => { void load(); }, 0);
      }
    });
    void load();
    return () => {
      live = false;
      generation.current++;
      authorizedUser.current = null;
      window.clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [requested, retry]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    unloadWarning.current = warn;
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); unloadWarning.current = null; };
  }, [dirty]);

  const change = (next: SiteOrder) => {
    if (!authorizedUser.current || pendingRef.current || !snapshot.current) return;
    snapshot.current.draft = next;
    setOrder(copy(next));
  };
  const reorderSections = (ids: SectionId[]) => {
    if (!snapshot.current) return;
    const known = snapshot.current.draft.sections_order;
    if (ids.length !== known.length || new Set(ids).size !== ids.length || ids.some(id => !known.includes(id))) return;
    change({ ...snapshot.current.draft, sections_order: [...ids] });
  };
  const reorderProjects = (visibleIds: string[]) => {
    const state = snapshot.current;
    if (!state || new Set(visibleIds).size !== visibleIds.length) return;
    const full = orderProjects(state.projects, state.draft.projects_order).map(project => project.id);
    if (visibleIds.some(id => !full.includes(id))) return;
    const visible = new Set(visibleIds);
    let index = 0;
    change({ ...state.draft, projects_order: full.map(id => visible.has(id) ? visibleIds[index++] : id) });
  };

  const save = async () => {
    const state = snapshot.current;
    const userId = authorizedUser.current;
    if (!supabase || !state || !userId || pendingRef.current || same(state.base, state.draft)) return;
    const client = supabase;
    const version = generation.current;
    const current = () => mounted.current && generation.current === version && authorizedUser.current === userId;
    pendingRef.current = true;
    setPending(true);
    const draft = copy(state.draft);
    try {
      const validated = await client.auth.getUser();
      if (!current()) return;
      if (validated.error && ![401, 403].includes(validated.error.status ?? 0) && validated.error.name !== "AuthSessionMissingError") {
        throw new Error(validated.error.message);
      }
      if (validated.error || validated.data.user?.id !== userId) {
        authorizedUser.current = null;
        setAuthorized(false);
        setReady(false);
        return;
      }
      const admin = await client.from("admin_users").select("user_id").eq("user_id", userId).maybeSingle();
      if (!current()) return;
      if (admin.error) throw new Error(admin.error.message);
      if (admin.data?.user_id !== userId) {
        authorizedUser.current = null;
        setAuthorized(false);
        setReady(false);
        return;
      }
      // Preflight gives an early message; the PATCH also compares both base arrays.
      const latest = await client.from("site_content").select("id,sections_order,projects_order").eq("id", "main").single();
      if (!current()) return;
      if (latest.error) throw new Error(latest.error.message);
      if (!same(readOrder(latest.data), state.rawBase)) throw new Error("A ordem foi alterada em outra aba. Seu rascunho foi mantido; recarregue a edição antes de salvar.");
      const saved = await client.from("site_content").update(draft).eq("id", "main")
        .eq("sections_order", arrayLiteral(state.rawBase.sections_order))
        .eq("projects_order", arrayLiteral(state.rawBase.projects_order))
        .select("id,sections_order,projects_order").single();
      if (!current()) return;
      if (saved.error) throw new Error(saved.error.code === "PGRST116"
        ? "A ordem não foi confirmada: pode ter mudado em outra aba. Seu rascunho foi mantido; recarregue a edição antes de salvar."
        : saved.error.message);
      const confirmed = readOrder(saved.data);
      if (!same(confirmed, draft)) throw new Error("O banco não confirmou a ordem enviada. Seu rascunho foi mantido.");
      snapshot.current = { ...state, base: copy(confirmed), draft: copy(confirmed), rawBase: copy(confirmed) };
      setOrder(copy(confirmed));
      notify("Ordem salva.", false);
    } catch (error) {
      if (current()) notify(error instanceof Error ? error.message : "Falha ao salvar a ordem. Seu rascunho foi mantido.");
    } finally {
      if (mounted.current && generation.current === version) { pendingRef.current = false; setPending(false); }
    }
  };

  const leave = () => {
    if (pendingRef.current || (dirty && !window.confirm("Descartar as alterações de ordem e voltar ao site?"))) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("edit");
    if (unloadWarning.current) window.removeEventListener("beforeunload", unloadWarning.current);
    generation.current++;
    authorizedUser.current = null;
    setRequested(false);
    setAuthorized(false);
    setToast(null);
    window.location.assign(`${url.pathname}${url.search}${url.hash}`);
  };

  if (!requested || !authorized) return children(null);
  return <div className="visual-layout-editor visual-layout-editor--editing">
    {children(ready ? { order, disabled: pending, reorderSections, reorderProjects } : null)}
    <aside className="visual-layout-toolbar" aria-label="Organizar o site" aria-busy={pending}>
      <div className="visual-layout-toolbar__help">
        <strong>Organizar o site</strong>
        <span>Arraste pelas alças no site. Pelo teclado: foque a alça, pressione Espaço, use as setas e confirme com Espaço. Escape cancela.</span>
        <small role="status">{pending ? "Aguarde…" : !ready ? "Edição bloqueada: carregue a ordem salva para continuar." : dirty ? "Alterações ainda não salvas" : "Ordem salva"}</small>
      </div>
      <div className="visual-layout-toolbar__actions">
        {!ready && <button type="button" disabled={pending} onClick={() => setRetry(value => value + 1)}>Recarregar edição</button>}
        <button type="button" className="visual-layout-toolbar__save" disabled={pending || !ready || !dirty} onClick={() => void save()}>Salvar ordem</button>
        <button type="button" disabled={pending || !ready || !dirty} onClick={() => snapshot.current && change(copy(snapshot.current.base))}>Descartar</button>
        <button type="button" disabled={pending} onClick={leave}>Voltar ao site</button>
      </div>
    </aside>
    {toast && <div key={toast.id} className={`visual-layout-toast${toast.error ? " visual-layout-toast--error" : ""}`} role={toast.error ? "alert" : "status"}>
      <span>{toast.message}</span><button type="button" aria-label="Fechar aviso" onClick={() => setToast(null)}>×</button>
    </div>}
  </div>;
}
