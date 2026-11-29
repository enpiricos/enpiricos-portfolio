import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowLeft,
  Users,
  BriefcaseBusiness,
  ListOrdered,
  Building2,
  Check,
  CircleAlert,
  Code2,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  FolderKanban,
  GraduationCap,
  Globe,
  Hash,
  ImagePlus,
  KeyRound,
  Layers,
  Link,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  Palette,
  Pencil,
  Phone,
  Plus,
  Save,
  Search,
  Tag,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faGithub,
  faInstagram,
  faLinkedin,
  faWhatsapp,
  faYoutube,
} from "@fortawesome/free-brands-svg-icons";
import { TechnologyIcon, technologyIcons, technologyMatchesQuery, canonicalTechnologyName } from "./components/TechnologyIcon";
import { BuildVersion } from "./components/BuildVersion";
import { ProjectTechnologyPicker } from "./components/ProjectTechnologyPicker";
import { projectGroups, projectGroupLabel, resolveProjectGroup } from "./lib/projectGroups";
import { RegisteredKnowledge, type RegisteredKnowledgeItem } from "./components/RegisteredKnowledge";
import { findKnowledgeDuplicate } from "./lib/knowledgeDuplicates";
import { defaultPresentation, publishPresentation, resolvePresentation, type ProjectLayout } from "./lib/sitePresentation";
import { defaultSectionOrder, orderProjects, resolveSiteOrder, sectionLabels, type SiteOrder, type SectionId } from "./lib/siteOrder";
import { ClientManager } from "./components/ClientManager";
import { EducationManager } from "./components/EducationManager";
import { ExperienceManager } from "./components/ExperienceManager";
import { ProcessManager } from "./components/ProcessManager";
import { SortableList } from "./components/SortableList";
import type { AdminUi } from "./components/AdminUi";
import "./components/OrderControls.css";
import { supabase, supabaseConfigured, updateRecoveryPassword } from "./lib/supabase";
import { formatCnpj, formatPhone, formatCep, states } from "./lib/formats";
import { clearRecoveryUrl, hasRecoveryCallback, hasRecoveryError, hasRecoveryMethod, recoveryPending, setRecoveryPending } from "./lib/authRecovery";
import { PasswordRecovery, type RecoveryMode } from "./components/PasswordRecovery";
import "./admin.css";

type Project = {
  id: string;
  title: string;
  eyebrow: string;
  project_group?: string;
  description: string;
  stack: string;
  href: string;
  logo_url?: string;
  tone: "blue" | "black" | "white";
  sort_order: number;
  is_published: boolean;
};
type Tool = {
  id: string;
  name: string;
  category: string;
  icon: string;
  icon_name?: string;
  icon_url?: string;
  sort_order: number;
  is_published: boolean;
};
const knowledgeTypeValue = (category?: string | null) => `type:${(category || "").trim()
  .normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR").replace(/\s+/gu, " ")}`;

type KnowledgeEditorRequest = (
  | { kind: "projects"; item?: Project }
  | { kind: "tools"; item?: Tool }
) & { launcher?: HTMLElement | null };
type Company = {
  id: string;
  legal_name: string;
  trade_name: string;
  cnpj: string;
  contact_email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zip_code: string;
  website: string;
  instagram_url: string;
  linkedin_url: string;
  youtube_url: string;
  whatsapp_url: string;
};
type Developer = {
  id: string;
  full_name: string;
  role: string;
  bio: string;
  contact_email: string;
  phone: string;
  avatar_url: string;
  github_url: string;
  linkedin_url: string;
  instagram_url: string;
};
type Content = {
  id: string;
  show_projects: boolean;
  page_title: string;
  projects_layout: ProjectLayout;
  hero_kicker: string;
  hero_title: string;
  hero_lede: string;
  about_title: string;
  about_text_one: string;
  about_text_two: string;
  process_title: string;
  process_text: string;
  contact_title: string;
  contact_text: string;
};
type EditorTab = "projects" | "company" | "developer" | "content" | "tools";
type Tab = EditorTab | "clients" | "experiences" | "education" | "sections" | "processes";

function AdminItemCollection({ items, sortable, disabled, onReorder, children }: {
  items: (Project | Tool)[]; sortable: boolean; disabled: boolean;
  onReorder: (items: (Project | Tool)[]) => void;
  children: (item: Project | Tool, handle: ReactNode) => ReactNode;
}) {
  if (sortable) return <SortableList items={items} onReorder={onReorder} disabled={disabled}
    label="Ordem dos projetos" className="project-admin-list admin-sortable-projects"
    getLabel={item => "title" in item ? item.title : item.name || "Conhecimento"}
    renderItem={children} />;
  return <div className="project-admin-list">{items.map(item => <div key={item.id}>{children(item, null)}</div>)}</div>;
}
type Notice = { id: number; text: string; error: boolean };
const projectCategories = [
  "Aplicação", "Web", "Mobile", "API", "Integração", "Automação", "Dados e IA", "Outros",
];
const toolCategories = [
  "Ferramenta", "Frontend", "Backend", "Banco de dados", "DevOps", "Design",
  "Linguagem", "Framework", "Habilidade", "Inteligência artificial", "Automação",
  "Testes", "Segurança", "Dados", "Outros",
];
function categoryOptions(defaults: string[], existing: string[], current: string) {
  // Keep exact saved values, including blank or custom legacy categories.
  return [...new Set([...defaults, ...existing, current])];
}
const emptyProject: Omit<Project, "id"> = {
  title: "",
  eyebrow: projectCategories[0],
  project_group: "professional",
  description: "",
  stack: "",
  href: "",
  logo_url: "",
  tone: "blue",
  sort_order: 0,
  is_published: true,
};
const emptyTool: Omit<Tool, "id"> = {
  name: "",
  category: toolCategories[0],
  icon: "",
  icon_name: "Code2",
  icon_url: "",
  sort_order: 0,
  is_published: true,
};
const emptyCompany: Company = {
  id: "main",
  legal_name: "",
  trade_name: "",
  cnpj: "",
  contact_email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  zip_code: "",
  website: "",
  instagram_url: "",
  linkedin_url: "",
  youtube_url: "",
  whatsapp_url: "",
};
const emptyDeveloper: Developer = {
  id: "main",
  full_name: "",
  role: "",
  bio: "",
  contact_email: "",
  phone: "",
  avatar_url: "",
  github_url: "",
  linkedin_url: "",
  instagram_url: "",
};
const emptyContent: Content = {
  id: "main",
  show_projects: true,
  ...defaultPresentation,
  hero_kicker: "",
  hero_title: "",
  hero_lede: "",
  about_title: "",
  about_text_one: "",
  about_text_two: "",
  process_title: "",
  process_text: "",
  contact_title: "",
  contact_text: "",
};
const tabs = [
  { id: "projects", label: "Projetos", Icon: FolderKanban },
  { id: "clients", label: "Clientes", Icon: Users },
  { id: "experiences", label: "Experiências", Icon: BriefcaseBusiness },
  { id: "education", label: "Formação", Icon: GraduationCap },
  { id: "processes", label: "Processos", Icon: Layers },
  { id: "sections", label: "Seções do site", Icon: ListOrdered },
  { id: "company", label: "Empresa", Icon: Building2 },
  { id: "developer", label: "Desenvolvedor", Icon: UserRound },
  { id: "content", label: "Textos do site", Icon: FileText },
  { id: "tools", label: "Conhecimentos", Icon: Code2 },
] as const;
const companyFields: [keyof Company, string][] = [
  ["legal_name", "Razão social"],
  ["trade_name", "Nome fantasia"],
  ["contact_email", "E-mail"],
  ["phone", "Telefone"],
  ["zip_code", "CEP"],
  ["address", "Endereço"],
  ["city", "Cidade"],
  ["state", "Estado"],
  ["website", "Site"],
  ["instagram_url", "Instagram"],
  ["linkedin_url", "LinkedIn"],
  ["youtube_url", "YouTube"],
  ["whatsapp_url", "WhatsApp"],
];
const developerFields: [keyof Developer, string][] = [
  ["full_name", "Nome completo"],
  ["role", "Cargo / atuação"],
  ["bio", "Bio"],
  ["contact_email", "E-mail profissional"],
  ["phone", "Telefone"],
  ["github_url", "GitHub"],
  ["linkedin_url", "LinkedIn"],
  ["instagram_url", "Instagram"],
];
const contentFields: [Exclude<keyof Content, "show_projects" | "projects_layout">, string][] = [
  ["page_title", "Título da página (aba do navegador)"],
  ["hero_title", "Título principal"],
  ["hero_lede", "Texto principal"],
  ["about_title", "Título — Sobre"],
  ["about_text_one", "Sobre — primeiro texto"],
  ["about_text_two", "Sobre — segundo texto"],
  ["contact_title", "Título — Contato"],
  ["contact_text", "Texto — Contato"],
];
const socialIcons = {
  github_url: faGithub,
  instagram_url: faInstagram,
  linkedin_url: faLinkedin,
  whatsapp_url: faWhatsapp,
  youtube_url: faYoutube,
};

export function FieldIcon({ name }: { name: string }) {
  if (name in socialIcons)
    return (
      <FontAwesomeIcon icon={socialIcons[name as keyof typeof socialIcons]} />
    );
  const Icon = name.includes("email")
    ? Mail
    : name === "phone"
      ? Phone
      : name === "password"
        ? LockKeyhole
        : name === "cnpj" || name === "zip_code"
          ? Hash
          : ["city", "state", "address"].includes(name)
            ? MapPin
            : name === "website"
              ? Globe
              : name === "href"
                ? Link
                : name === "tone"
                  ? Palette
                  : name === "stack"
                    ? Layers
                    : name === "category" || name === "eyebrow"
                      ? Tag
                      : name.includes("name") || name === "role"
                        ? UserRound
                        : FileText;
  return <Icon aria-hidden="true" />;
}
export function Field({
  name,
  label,
  children,
}: {
  name: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="form-field">
      <span className="field-heading">
        <FieldIcon name={name} />
        {label}
      </span>
      {children}
    </label>
  );
}
export function VisibilityControl({
  value,
  onChange,
  project = false,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  project?: boolean;
}) {
  const help = useId();
  return (
    <div className="visibility-control">
      <button
        type="button"
        className="visibility-switch"
        role="switch"
        aria-checked={value}
        aria-label={
          project ? "Exibir projeto no site" : "Exibir conhecimento no site"
        }
        aria-describedby={help}
        onClick={() => onChange(!value)}
      >
        <span>{value ? <Check /> : <X />}</span>
      </button>
      <div>
        <strong>{value ? "Exibido no site" : "Oculto do site"}</strong>
        <p id={help}>
          {project
            ? "Mostra ou oculta o cartão em Projetos."
            : "Mostra ou oculta este ícone na faixa de conhecimentos."}{" "}
          A alteração será aplicada ao salvar.
        </p>
      </div>
    </div>
  );
}
export function Modal({
  title,
  close,
  children,
  busy = false,
  restoreFocusTo,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  busy?: boolean;
  restoreFocusTo?: HTMLElement | null;
}) {
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = restoreFocusTo ?? (document.activeElement as HTMLElement | null);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) {
          e.preventDefault();
          close();
        }
      }}
    >
      <section
        ref={panel}
        tabIndex={-1}
        className="admin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(e) => {
          if (e.key === "Escape" && !busy) {
            e.stopPropagation();
            close();
          }
          if (e.key === "Tab") {
            const targets = Array.from(
              panel.current?.querySelectorAll<HTMLElement>(
                'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]',
              ) ?? [],
            ).filter((el) => el.getClientRects().length);
            const first = targets[0];
            const last = targets[targets.length - 1];
            if (!first) {
              e.preventDefault();
              return;
            }
            if (
              e.shiftKey &&
              (document.activeElement === first ||
                document.activeElement === panel.current)
            ) {
              e.preventDefault();
              last.focus();
            } else if (
              !e.shiftKey &&
              (document.activeElement === last ||
                document.activeElement === panel.current)
            ) {
              e.preventDefault();
              first.focus();
            }
          }
        }}
      >
        <header>
          <div>
            <p className="admin-kicker">/ edição</p>
            <h2 id={titleId}>{title}</h2>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={close}
            disabled={busy}
            aria-label="Fechar modal"
          >
            <X />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
function Toast({
  notice,
  dismiss,
}: {
  notice: Notice | null;
  dismiss: () => void;
}) {
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(dismiss, 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return notice ? (
    <div
      className={"admin-toast " + (notice.error ? "error" : "success")}
      role={notice.error ? "alert" : "status"}
    >
      {notice.error ? <CircleAlert /> : <Check />}
      <span>{notice.text}</span>
      <button onClick={dismiss} aria-label="Fechar notificação">
        <X />
      </button>
    </div>
  ) : null;
}
function ImageUpload({
  label,
  url,
  onUpload,
  onRemove,
}: {
  label: string;
  url?: string;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  return (
    <div className="image-upload">
      {url && <img src={url} alt={"Prévia: " + label} />}
      <label className="file-button">
        <ImagePlus />
        {label}
        <input
          type="file"
          accept="image/png,image/jpeg,image/svg+xml,image/webp"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) onUpload(file);
            e.currentTarget.value = "";
          }}
        />
      </label>
      {url && (
        <button className="admin-secondary" type="button" onClick={onRemove}>
          <Trash2 /> Remover imagem
        </button>
      )}
    </div>
  );
}
const errorText = (error: unknown) =>
  error && typeof error === "object" && "message" in error
    ? String(error.message)
    : "Não foi possível concluir a operação. Tente novamente.";
function normaliseCompany(company: Company): Company {
  return {
    ...company,
    cnpj: formatCnpj(company.cnpj),
    phone: formatPhone(company.phone),
    zip_code: formatCep(company.zip_code),
  };
}
function recordDraft<T extends object>(record: T, defaults: T): T {
  return Object.fromEntries(
    Object.keys(defaults).map((key) => [
      key,
      record[key as keyof T] ?? defaults[key as keyof T],
    ]),
  ) as T;
}
function Info({
  name,
  label,
  value,
}: {
  name: string;
  label: string;
  value: string;
}) {
  return (
    <div className="summary-info">
      <span className="field-heading">
        <FieldIcon name={name} />
        {label}
      </span>
      <strong>{value || "Não informado"}</strong>
    </div>
  );
}
function Summary({
  title,
  edit,
  children,
}: {
  title: string;
  edit: () => void;
  children: ReactNode;
}) {
  return (
    <section className="admin-panel">
      <div className="panel-heading">
        <h2>{title}</h2>
        <button className="admin-primary" onClick={edit}>
          <Pencil /> Editar
        </button>
      </div>
      <div className="summary-grid">{children}</div>
    </section>
  );
}
export function IconPicker({
  name,
  url,
  select,
  tools = [],
}: {
  name?: string;
  url?: string;
  select: (name: string) => void;
  tools?: readonly RegisteredKnowledgeItem[];
}) {
  const [search, setSearch] = useState("");
  const options = useMemo(() => technologyIcons.filter((icon) =>
    technologyMatchesQuery(icon.name, search),
  ), [search]);
  const usedIcons = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tool of tools) {
      if (tool.icon_url?.trim()) continue;
      const icon = canonicalTechnologyName(tool.icon_name?.trim() || tool.icon?.trim() || tool.name || "");
      if (icon) counts.set(icon, (counts.get(icon) || 0) + 1);
    }
    return counts;
  }, [tools]);
  const selectedName = canonicalTechnologyName(name || "") || name;
  return (
    <section className="icon-selector" aria-label="Escolha um ícone">
      <Field name="category" label="Escolha um ícone">
        <input
          type="search"
          placeholder="Buscar tecnologia ou ícone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Field>
      {tools.length > 0 && <p className="icon-usage-help">O selo ✓ indica ícone já usado. Conhecimentos com nomes distintos podem usar o mesmo ícone.</p>}
      <div className="icon-catalog">
        {[...new Set(options.map((icon) => icon.category))].map((category) => (
          <div className="icon-picker-group" key={category}>
            <h3>{category}</h3>
            <div className="icon-picker">
              {options
                .filter((icon) => icon.category === category)
                .map((icon) => (
                  <button
                    type="button"
                    key={icon.name}
                    title={icon.name + (usedIcons.has(icon.name) ? ` · Já usado em ${usedIcons.get(icon.name)} conhecimento(s)` : "")}
                    aria-label={icon.name}
                    aria-description={usedIcons.has(icon.name) ? `Já usado em ${usedIcons.get(icon.name)} conhecimento(s)` : undefined}
                    aria-pressed={!url && selectedName === icon.name}
                    onClick={() => select(icon.name)}
                  >
                    <TechnologyIcon name={icon.name} />
                    {usedIcons.has(icon.name) && <span className="icon-usage-badge" aria-hidden="true">✓</span>}
                  </button>
                ))}
            </div>
          </div>
        ))}
        {options.length === 0 && (
          <p>Nenhum ícone encontrado. Você também pode enviar uma imagem.</p>
        )}
      </div>
    </section>
  );
}

export default function AdminApp() {
  const [recoveryMode, setRecoveryMode] = useState<RecoveryMode | null>(() => hasRecoveryCallback() ? "checking" : null);
  const recoveryGrant = useRef<string | null>(null);
  const recoveryValidation = useRef(false);
  const authRevision = useRef(0);
  const recoveryError = useRef(hasRecoveryError());
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState<Tab>("projects");
  const [processVisited, setProcessVisited] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeId = useRef(0);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tools, setTools] = useState<Tool[]>([]);
  const [knowledgeSearch, setKnowledgeSearch] = useState("");
  const [knowledgeType, setKnowledgeType] = useState("");
  const knowledgeTypes = useMemo(() => {
    const categories = new Map<string, string>();
    for (const tool of tools) {
      const value = knowledgeTypeValue(tool.category);
      if (!categories.has(value)) categories.set(value, tool.category?.trim() || "Sem categoria");
    }
    return [...categories].sort((left, right) => left[1].localeCompare(right[1], "pt-BR"));
  }, [tools]);
  const visibleTools = useMemo(() => tools.filter(tool =>
    (!knowledgeType || knowledgeTypeValue(tool.category) === knowledgeType)
    && (!knowledgeSearch.trim() || [tool.name, tool.icon_name, tool.icon, tool.category]
      .some(value => value && technologyMatchesQuery(value, knowledgeSearch))),
  ), [tools, knowledgeSearch, knowledgeType]);
  useEffect(() => {
    if (knowledgeType && !knowledgeTypes.some(([value]) => value === knowledgeType)) setKnowledgeType("");
  }, [knowledgeType, knowledgeTypes]);
  const [company, setCompany] = useState(emptyCompany);
  const [developer, setDeveloper] = useState(emptyDeveloper);
  const [content, setContent] = useState(emptyContent);
  const [modal, setModal] = useState<EditorTab | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [projectForm, setProjectForm] = useState(emptyProject);
  const [toolForm, setToolForm] = useState(emptyTool);
  const [loadingKnowledge, setLoadingKnowledge] = useState(false);
  const [editorLoadFailure, setEditorLoadFailure] = useState<KnowledgeEditorRequest | null>(null);
  const editorLauncher = useRef<HTMLElement | null>(null);
  const [companyForm, setCompanyForm] = useState(emptyCompany);
  const [developerForm, setDeveloperForm] = useState(emptyDeveloper);
  const [contentForm, setContentForm] = useState(emptyContent);
  const [presentationAvailable, setPresentationAvailable] = useState(false);
  const [siteOrder, setSiteOrder] = useState<SiteOrder>(resolveSiteOrder);
  const [sectionDraft, setSectionDraft] = useState<SectionId[]>([...defaultSectionOrder]);
  const [orderAvailable, setOrderAvailable] = useState(false);
  const displayedProjects = orderProjects(projects, siteOrder.projects_order);
  const notify = (text: string, error = false) =>
    setNotice({ id: ++noticeId.current, text, error });
  const run = async (action: () => Promise<void>) => {
    if (locked.current) return false;
    locked.current = true;
    setBusy(true);
    try {
      await action();
      return true;
    } catch (error) {
      notify(errorText(error), true);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  useEffect(() => {
    if (!supabase) {
      setChecking(false);
      return;
    }
    if (recoveryError.current) setRecoveryPending(false);
    let live = true;
    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (live) {
          if (error) notify(error.message, true);
          const revision = authRevision.current;
          if (!recoveryError.current && data.session && recoveryPending(data.session) && hasRecoveryMethod(data.session)) {
            recoveryValidation.current = true;
            const validated = await supabase!.auth.getUser(data.session.access_token);
            recoveryValidation.current = false;
            if (!live) return;
            if (revision !== authRevision.current) {
              setRecoveryMode(current => current === "checking" ? "invalid" : current);
              setChecking(false);
              return;
            }
            if (!validated.error && validated.data.user?.id === data.session.user.id) {
              recoveryGrant.current = validated.data.user.id;
              setRecoveryMode("verified");
              clearRecoveryUrl();
            } else {
              setRecoveryPending(false);
              setRecoveryMode("invalid");
              clearRecoveryUrl();
            }
          }
          setSession(data.session);
          setChecking(false);
        }
      })
      .catch((error) => {
        recoveryValidation.current = false;
        if (live) {
          setRecoveryMode(current => current === "checking" ? "invalid" : current);
          notify(errorText(error), true);
          setChecking(false);
        }
      });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (live) {
        if (event !== "INITIAL_SESSION") authRevision.current += 1;
        if (recoveryGrant.current && (!next || next.user.id !== recoveryGrant.current || !recoveryPending(next) || !hasRecoveryMethod(next))) {
          recoveryGrant.current = null;
          setRecoveryPending(false);
          setRecoveryMode(current => current === "verified" || current === "checking" ? "invalid" : current);
        }
        if (event === "PASSWORD_RECOVERY" && next && hasRecoveryMethod(next)) {
          setRecoveryPending(true, next);
          recoveryGrant.current = next.user.id;
          setRecoveryMode("verified");
          setPassword("");
          clearRecoveryUrl();
        }
        setSession(next);
        if (!next) {
          recoveryGrant.current = null;
          setRecoveryMode(current => current === "verified" ? "invalid" : current);
          setAuthorized(false);
          setModal(null);
          setEditorLoadFailure(null);
        }
      }
    });
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (checking || recoveryMode !== "checking") return;
    // Supabase emits PASSWORD_RECOVERY asynchronously after URL validation.
    const timer = window.setTimeout(() => {
      // Role lookup can finish before the independent Auth revalidation.
      if (recoveryValidation.current) return;
      setRecoveryMode(current => current === "checking" ? "invalid" : current);
      clearRecoveryUrl();
    }, 750);
    return () => window.clearTimeout(timer);
  }, [checking, recoveryMode]);
  useEffect(() => {
    if (!session || !supabase) return;
    let live = true;
    setChecking(true);
    supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!live) return;
        setAuthorized(Boolean(data) && !error);
        setChecking(false);
        if (error) notify("Autorização: " + error.message, true);
        else if (!data)
          notify("Este usuário não está autorizado como administrador.", true);
      });
    return () => {
      live = false;
    };
  }, [session?.user.id]);
  useEffect(() => {
    if (!authorized || recoveryMode) return;
    let live = true;
    setLoadingData(true);
    // Loading must not be discarded by the mutation lock used during sign-in.
    void loadData()
      .catch((error) => {
        if (live) {
          setLoadError(errorText(error));
          notify(errorText(error), true);
        }
      })
      .finally(() => {
        if (live) setLoadingData(false);
      });
    return () => {
      live = false;
    };
  }, [authorized, recoveryMode]);
  async function loadData() {
    if (!supabase) return;
    const [p, t, c, d, s] = await Promise.all([
      supabase.from("projects").select("*").order("created_at").order("id"),
      supabase.from("tools").select("*").order("created_at").order("id"),
      supabase
        .from("company_profile")
        .select("*")
        .eq("id", "main")
        .maybeSingle(),
      supabase
        .from("developer_profile")
        .select("*")
        .eq("id", "main")
        .maybeSingle(),
      supabase.from("site_content").select("*").eq("id", "main").maybeSingle(),
    ]);
    if (!p.error) setProjects(p.data ?? []);
    if (!t.error) setTools(t.data ?? []);
    if (c.data)
      setCompany(
        normaliseCompany(recordDraft(c.data as Company, emptyCompany)),
      );
    if (d.data) setDeveloper(recordDraft(d.data as Developer, emptyDeveloper));
    if (s.data) {
      setContent({ ...recordDraft(s.data as Content, emptyContent), ...resolvePresentation(s.data) });
      setPresentationAvailable(Object.hasOwn(s.data, "page_title") && Object.hasOwn(s.data, "projects_layout"));
      const savedOrder = resolveSiteOrder(s.data);
      setSiteOrder(savedOrder);
      setSectionDraft(savedOrder.sections_order);
      setOrderAvailable(Object.hasOwn(s.data, "projects_order") && Object.hasOwn(s.data, "sections_order"));
    }
    const errors = [p, t, c, d, s].flatMap((r, i) =>
      r.error
        ? [
            ["Projetos", "Conhecimentos", "Empresa", "Desenvolvedor", "Textos"][
              i
            ] +
              ": " +
              r.error.message,
          ]
        : [],
    );
    if (errors.length) {
      setLoadError(errors.join("; "));
      throw new Error(errors.join("; "));
    }
    setLoadError("");
  }
  function requestPasswordLink(address: string) {
    return run(async () => {
      if (!supabase) throw new Error("Autenticação não configurada.");
      const result = await supabase.auth.resetPasswordForEmail(address, {
        redirectTo: window.location.origin + "/admin?flow=recovery",
      });
      if (result.error) {
        if (result.error.status === 429) throw new Error("Muitas solicitações. Aguarde antes de pedir outro e-mail.");
        throw new Error("Não foi possível enviar o link agora. Tente novamente em alguns instantes.");
      }
    });
  }
  function saveRecoveredPassword(nextPassword: string) {
    return run(async () => {
      if (!supabase || recoveryMode !== "verified" || !session || !recoveryPending(session) || !hasRecoveryMethod(session) || recoveryGrant.current !== session.user.id) {
        setRecoveryMode("invalid");
        throw new Error("Valide um novo link enviado ao seu e-mail antes de alterar a senha.");
      }
      if (nextPassword.length < 12) throw new Error("Use uma senha com pelo menos 12 caracteres.");
      const revision = authRevision.current;
      const current = await supabase.auth.getSession();
      if (current.error || revision !== authRevision.current || !current.data.session || current.data.session.user.id !== recoveryGrant.current || current.data.session.access_token !== session.access_token) {
        recoveryGrant.current = null;
        setRecoveryPending(false);
        setRecoveryMode("invalid");
        throw new Error("Sua sessão mudou. Solicite um novo link para redefinir a senha.");
      }
      const { error } = await updateRecoveryPassword(current.data.session, nextPassword);
      if (error) {
        if (error.status === 401 || error.status === 403) {
          recoveryGrant.current = null;
          setRecoveryMode("invalid");
          throw new Error("Seu link expirou. Solicite um novo e-mail para redefinir a senha.");
        }
        throw new Error(error.code === "same_password" ? "Escolha uma senha diferente da atual." : "Não foi possível salvar a senha. Verifique se ela atende às regras de segurança e tente novamente.");
      }
      recoveryGrant.current = null;
      setRecoveryPending(false);
      setPassword("");
      setRecoveryMode("complete");
      notify("Senha alterada com sucesso.");
    });
  }
  function exitRecovery() {
    if (busy) return;
    if (recoveryMode === "verified") {
      void run(async () => {
        const { error } = await supabase!.auth.signOut({ scope: "local" });
        if (error) throw error;
        recoveryGrant.current = null;
        setRecoveryPending(false);
        setRecoveryMode(null);
        clearRecoveryUrl();
      });
    } else {
      recoveryGrant.current = null;
      setRecoveryPending(false);
      setRecoveryMode(null);
      clearRecoveryUrl();
    }
  }
  function toggleProjectSection() {
    if (loadError) return;
    void run(async () => {
      const { data, error } = await supabase!.from("site_content")
        .update({ show_projects: !content.show_projects }).eq("id", "main").select().single();
      if (error) throw error;
      setContent(recordDraft(data as Content, emptyContent));
      notify(data.show_projects ? "Seção de projetos exibida no site." : "Seção de projetos ocultada do site.");
    });
  }
  function saveSiteOrder(change: Partial<SiteOrder>) {
    if (loadError) return;
    void run(async () => {
      if (!orderAvailable) throw new Error("Aplique a atualização de clientes, experiências e ordenação no banco e recarregue o painel.");
      const { data, error } = await supabase!.from("site_content").update(change).eq("id", "main").select().single();
      if (error) throw error;
      if (!data) throw new Error("Não foi possível confirmar a ordem salva.");
      const savedOrder = resolveSiteOrder(data);
      setSiteOrder(savedOrder);
      if (change.sections_order) setSectionDraft(savedOrder.sections_order);
      notify("Ordem salva. Recarregue o site para conferir.");
    });
  }
  function openProject(project?: Project) {
    openKnowledgeEditor({ kind: "projects", item: project });
  }
  function openTool(tool?: Tool) {
    openKnowledgeEditor({ kind: "tools", item: tool });
  }
  function openKnowledgeEditor(request: KnowledgeEditorRequest) {
    if (busy || loadingData || loadError || modal) return;
    const active = document.activeElement;
    const launcher = request.launcher?.isConnected ? request.launcher
      : active instanceof HTMLElement ? active : null;
    void run(async () => {
      const revision = authRevision.current;
      setLoadingKnowledge(true);
      try {
        if (!supabase) throw new Error("Conexão não configurada.");
        const latest = await supabase.from("tools")
          .select("id,name,category,icon,icon_name,icon_url,is_published,sort_order")
          .order("created_at").order("id");
        if (latest.error) throw latest.error;
        if (!Array.isArray(latest.data)) throw new Error("Consulta sem confirmação dos dados.");
        if (revision !== authRevision.current) return;
        const records = latest.data as Tool[];
        setTools(records);
        if (request.kind === "projects") {
          setProjectForm(request.item ? recordDraft(request.item, emptyProject) : {
            ...emptyProject,
            sort_order: Math.max(0, ...projects.map(project => project.sort_order)) + 1,
          });
        } else {
          const id = request.item?.id;
          const current = id ? records.find(tool => tool.id === id) : undefined;
          if (request.item && !current) throw new Error("Este conhecimento não está mais cadastrado. Recarregue o painel.");
          setToolForm(current ? recordDraft(current, emptyTool) : {
            ...emptyTool,
            sort_order: Math.max(0, ...records.map(tool => tool.sort_order)) + 1,
          });
        }
        setEditing(request.item?.id ?? null);
        setEditorLoadFailure(null);
        editorLauncher.current = launcher;
        setModal(request.kind);
      } catch (error) {
        if (revision !== authRevision.current) return;
        setEditorLoadFailure({ ...request, launcher });
        throw new Error("Não foi possível atualizar os conhecimentos. " + errorText(error));
      } finally {
        setLoadingKnowledge(false);
      }
    });
  }
  function openProfile(kind: "company" | "developer" | "content") {
    if (busy || loadError) return;
    setCompanyForm({ ...company });
    setDeveloperForm({ ...developer, phone: formatPhone(developer.phone) });
    setContentForm({ ...content });
    setModal(kind);
  }
  function save(event: FormEvent) {
    event.preventDefault();
    if (loadError) {
      notify("Recarregue os dados antes de editar.", true);
      return;
    }
    void run(async () => {
      if (!supabase || !modal) return;
      if (modal === "projects" || modal === "tools") {
        const payload: Record<string, unknown> =
          modal === "projects"
            ? { ...projectForm, href: projectForm.href.trim() }
            : { ...toolForm, name: toolForm.name.trim() };
        if (modal === "tools") {
          // Include hidden rows and re-read immediately before writing: the
          // editor's initial list may have become stale in another client.
          const latest = await supabase.from("tools").select("id,name,icon,icon_name,icon_url");
          if (latest.error) throw latest.error;
          if (!latest.data) throw new Error("Não foi possível verificar os conhecimentos. Tente novamente.");
          const duplicate = findKnowledgeDuplicate(toolForm, latest.data, editing);
          if (duplicate) throw new Error(
            `Este conhecimento já está cadastrado (${duplicate.name?.trim() || duplicate.icon_name || duplicate.icon || "imagem personalizada"}). Edite o cadastro existente.`,
          );
        }
        const result = editing
          ? await supabase
              .from(modal)
              .update(payload)
              .eq("id", editing)
              .select()
              .single()
          : await supabase.from(modal).insert(payload).select().single();
        if (result.error) throw result.error;
        if (modal === "projects")
          setProjects((current) =>
            editing
              ? current.map((p) =>
                  p.id === editing ? (result.data as Project) : p,
                )
              : [...current, result.data as Project],
          );
        else
          setTools((current) =>
            editing
              ? current.map((t) =>
                  t.id === editing ? (result.data as Tool) : t,
                )
              : [...current, result.data as Tool],
          );
      } else {
        const table =
          modal === "company"
            ? "company_profile"
            : modal === "developer"
              ? "developer_profile"
              : "site_content";
        const value: Record<string, unknown> =
          modal === "company"
            ? companyForm
            : modal === "developer"
              ? developerForm
              : { ...contentForm };
        if (modal === "content") {
          // Managed independently by ProcessManager; never overwrite its newer draft.
          delete value.process_title;
          delete value.process_text;
          if (!presentationAvailable) {
            const next = resolvePresentation(contentForm);
            if (next.page_title !== content.page_title || next.projects_layout !== content.projects_layout) {
              throw new Error("O banco precisa da atualização de título e disposição dos projetos. Aplique a migração 20261128000100_site_presentation.sql e recarregue o painel. Seu rascunho foi preservado.");
            }
            delete value.page_title;
            delete value.projects_layout;
          } else Object.assign(value, resolvePresentation(contentForm));
        }
        const result = await supabase
          .from(table)
          .upsert(value)
          .select()
          .single();
        if (result.error) throw result.error;
        if (modal === "company")
          setCompany(
            normaliseCompany(recordDraft(result.data as Company, emptyCompany)),
          );
        else if (modal === "developer")
          setDeveloper(recordDraft(result.data as Developer, emptyDeveloper));
        else {
          const savedContent = { ...recordDraft(result.data as Content, emptyContent), ...resolvePresentation(result.data) };
          setContent(savedContent);
          publishPresentation(savedContent);
        }
      }
      setModal(null);
      notify("Alterações salvas.");
    });
  }
  function toggle(kind: "projects" | "tools", item: Project | Tool) {
    void run(async () => {
      if (!supabase) return;
      const result = await supabase
        .from(kind)
        .update({ is_published: !item.is_published })
        .eq("id", item.id)
        .select()
        .single();
      if (result.error) throw result.error;
      if (kind === "projects")
        setProjects((current) =>
          current.map((p) => (p.id === item.id ? (result.data as Project) : p)),
        );
      else
        setTools((current) =>
          current.map((t) => (t.id === item.id ? (result.data as Tool) : t)),
        );
      notify(
        result.data.is_published
          ? "Agora este item aparece no site."
          : "Item ocultado do site.",
      );
    });
  }
  function remove(kind: "projects" | "tools", id: string) {
    if (!window.confirm("Excluir este item? Essa ação não pode ser desfeita."))
      return;
    void run(async () => {
      if (!supabase) return;
      const result = await supabase
        .from(kind)
        .delete()
        .eq("id", id)
        .select("id")
        .single();
      if (result.error) throw result.error;
      if (kind === "projects")
        setProjects((current) => current.filter((p) => p.id !== id));
      else setTools((current) => current.filter((t) => t.id !== id));
      notify("Item excluído.");
    });
  }
  function upload(file: File, folder: string, done: (url: string) => void) {
    void run(async () => {
      if (!supabase) return;
      const extensions: Record<string, string> = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/webp": "webp",
        "image/svg+xml": "svg",
      };
      if (!Object.hasOwn(extensions, file.type))
        throw new Error("Escolha uma imagem PNG, JPG, WebP ou SVG.");
      if (file.size > 5 * 1024 * 1024)
        throw new Error("A imagem deve ter no máximo 5 MB.");
      const result = await supabase.storage
        .from("profile-assets")
        .upload(
          folder + "/" + crypto.randomUUID() + "." + extensions[file.type],
          file,
          { contentType: file.type },
        );
      if (result.error) throw result.error;
      done(
        supabase.storage.from("profile-assets").getPublicUrl(result.data.path)
          .data.publicUrl,
      );
      notify("Imagem carregada. Salve para aplicar a alteração.");
    });
  }
  function lookupCnpj() {
    void run(async () => {
      const clean = companyForm.cnpj.replace(/\D/g, "");
      if (clean.length !== 14)
        throw new Error("Digite um CNPJ com 14 números.");
      const response = await fetch(
        "https://brasilapi.com.br/api/cnpj/v1/" + clean,
      );
      if (!response.ok)
        throw new Error(
          "Não foi possível consultar este CNPJ. Confira o número ou tente novamente.",
        );
      const data = await response.json();
      setCompanyForm((current) =>
        normaliseCompany({
          ...current,
          legal_name: data.razao_social || current.legal_name,
          trade_name: data.nome_fantasia || current.trade_name,
          address:
            [
              data.descricao_tipo_de_logradouro,
              data.logradouro,
              data.numero,
              data.complemento,
              data.bairro,
            ]
              .filter(Boolean)
              .join(" ") || current.address,
          city: data.municipio || current.city,
          state: data.uf || current.state,
          zip_code: data.cep || current.zip_code,
          phone: data.ddd_telefone_1 || current.phone,
          contact_email: data.email || current.contact_email,
        }),
      );
      notify("Dados consultados. Confira e salve a empresa.");
    });
  }
  const toast = <Toast notice={notice} dismiss={() => setNotice(null)} />;
  if (supabaseConfigured && recoveryMode) return (
    <div className="login-page">
      {toast}
      <div className="login-card recovery-card">
        <img src="/brand/enpiricos-logo.svg" alt="enpiricos" />
        <p className="admin-kicker">/ segurança da conta</p>
        <PasswordRecovery mode={recoveryMode} initialEmail={session?.user.email || email}
          emailLocked={Boolean(session) && recoveryMode === "request"} busy={busy}
          request={requestPasswordLink} save={saveRecoveredPassword}
          report={message => notify(message, true)} back={exitRecovery}
          retry={() => { recoveryGrant.current = null; setRecoveryMode("request"); clearRecoveryUrl(); }} />
        <BuildVersion />
      </div>
    </div>
  );
  if (checking || (authorized && loadingData))
    return (
      <div className="admin-loading">
        <LoaderCircle className="spin" />
        Carregando…
        <BuildVersion />
        {toast}
      </div>
    );
  if (!supabaseConfigured)
    return (
      <div className="setup-page">
        <h1>Administração não configurada</h1>
        <p>Configure a conexão com o Supabase para acessar o painel.</p>
        <a href="/">Voltar ao site</a>
        <BuildVersion />
      </div>
    );
  if (!session || !authorized)
    return (
      <div className="login-page">
        {toast}
        <div className="login-card">
          <img src="/brand/enpiricos-logo.svg" alt="enpiricos" />
          <p className="admin-kicker">/ área restrita</p>
          <h1>Bem-vindo de volta.</h1>
          <form
            className="admin-form"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const result = await supabase!.auth.signInWithPassword({
                  email,
                  password,
                });
                if (result.error)
                  throw new Error(
                    result.error.code === "invalid_credentials"
                      ? "E-mail ou senha incorretos."
                      : result.error.message,
                  );
              });
            }}
          >
            <fieldset disabled={busy}>
              <Field name="email" label="E-mail">
                <input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </Field>
              <Field name="password" label="Senha">
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </Field>
              <button type="submit" className="admin-primary">
                {busy ? "Entrando…" : "Entrar"}
              </button>
            </fieldset>
          </form>
          <button type="button" className="auth-link" disabled={busy} onClick={() => { setPassword(""); setRecoveryMode("request"); }}>
            <KeyRound />Esqueci minha senha
          </button>
          <a className="back-site" href="/">
            Voltar ao site
          </a>
          <BuildVersion />
        </div>
      </div>
    );
  const selected = tabs.find((t) => t.id === tab)!;
  const ui: AdminUi = { Field, Modal, ImageUpload };
  return (
    <div className="admin-shell">
      {toast}
      <aside className="admin-sidebar" inert={Boolean(modal)}>
        <a className="admin-logo" href="/">
          <img src="/brand/enpiricos-logo-branca.svg" alt="enpiricos" />
        </a>
        <nav className="admin-nav" aria-label="Administração">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              className={tab === id ? "active" : ""}
              title={label}
              onClick={() => { if (id === "processes") setProcessVisited(true); setTab(id); }}
            >
              <Icon />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <button type="button" disabled={busy} onClick={() => setRecoveryMode("request")}>
            <KeyRound />Alterar senha
          </button>
          <a href="/">
            <ArrowLeft />
            Ver site
          </a>
          <a href="/?edit=layout"><ListOrdered />Organizar site</a>
          <div className="logout-row">
            <button
              onClick={() =>
                void run(async () => {
                  const result = await supabase!.auth.signOut();
                  if (result.error) throw result.error;
                })
              }
            >
              <LogOut />
              Sair
            </button>
            <BuildVersion />
          </div>
        </div>
      </aside>
      <main className="admin-main" inert={Boolean(modal)}>
        <header className="admin-header">
          <div>
            <p className="admin-kicker">/ painel administrativo</p>
            <h1>
              <selected.Icon />
              {selected.label}
            </h1>
          </div>
          <span className="admin-user">
            <LockKeyhole />
            Sessão protegida
          </span>
        </header>
        {loadingKnowledge && <p role="status">Atualizando conhecimentos cadastrados…</p>}
        {editorLoadFailure && !loadError && <section className="admin-panel" role="alert">
          <h2>Atualize os conhecimentos antes de abrir o editor</h2>
          <p>Tente novamente para carregar os cadastros atuais.</p>
          <button type="button" className="admin-secondary" disabled={busy}
            onClick={() => openKnowledgeEditor(editorLoadFailure)}>Tentar abrir novamente</button>
        </section>}
        {loadError ? (
          <section className="admin-panel" role="alert">
            <h2>Não foi possível carregar os dados</h2>
            <p className="panel-description">
              A edição está bloqueada para evitar substituir informações
              existentes por campos vazios.
            </p>
            <button
              className="admin-primary"
              disabled={busy}
              onClick={() => void run(loadData)}
            >
              <LoaderCircle /> Tentar novamente
            </button>
          </section>
        ) : (
          <>
            {tab === "clients" && <ClientManager ui={ui} notify={notify} />}
            {tab === "education" && <EducationManager ui={ui} notify={notify} />}
            {tab === "experiences" && <ExperienceManager ui={ui} notify={notify} />}
            {processVisited && <div hidden={tab !== "processes"}><ProcessManager ui={ui} notify={notify} /></div>}
            {tab === "sections" && <section className="admin-panel">
              <h2>Ordem das seções do site</h2>
              <p className="panel-description">Arraste as alças e depois salve. Pelo teclado, use Espaço para segurar, setas para mover e Espaço para soltar. A ordem de leitura e navegação acompanha esta lista. Seções sem conteúdo continuam ocultas.</p>
              <p><a href="/?edit=layout">Organizar arrastando diretamente no site</a></p>
              {!orderAvailable && <p role="note">A ordenação precisa da atualização do banco de clientes, experiências e seções.</p>}
              <SortableList items={sectionDraft.map(id => ({ id }))} as="ol" className="order-list"
                label="Ordem das seções" getLabel={item => sectionLabels[item.id]} disabled={busy || !orderAvailable}
                onReorder={next => setSectionDraft(next.map(item => item.id))}
                renderItem={(item, handle) => <>{handle}<span>{sectionDraft.indexOf(item.id) + 1}. {sectionLabels[item.id]}</span></>} />
              <button type="button" className="admin-primary" disabled={busy || !orderAvailable} onClick={() => saveSiteOrder({ sections_order: sectionDraft })}><Save />Salvar ordem das seções</button>
            </section>}
            {tab === "projects" && (
              <section className="admin-panel project-section-settings">
                <h2>Seção de projetos no site</h2>
                {!orderAvailable && <p role="note">Para mudar a ordem dos projetos, aplique a atualização de clientes, experiências e ordenação no banco e recarregue o painel.</p>}
                <div className="visibility-control">
                  <button type="button" className="visibility-switch" role="switch" aria-label="Exibir seção de projetos"
                    aria-describedby="project-section-help" aria-checked={content.show_projects}
                    disabled={busy} onClick={toggleProjectSection}>
                    <span>{content.show_projects ? <Check /> : <X />}</span>
                  </button>
                  <div>
                    <strong>{content.show_projects ? "Seção exibida" : "Seção oculta"}</strong>
                    <p id="project-section-help">Mostra ou esconde toda a seção, o menu e o atalho de projetos no site. Salvo imediatamente, sem apagar projetos nem alterar a visibilidade individual.</p>
                  </div>
                </div>
              </section>
            )}
            {(tab === "projects" || tab === "tools") && (
              <section className="admin-panel">
                <div className="panel-heading">
                  <div>
                    <p className="admin-kicker">
                      {tab === "projects" ? projects.length : tools.length}{" "}
                      cadastrados
                    </p>
                    <h2>
                      {tab === "projects"
                        ? "Seus projetos"
                        : "Ferramentas e conhecimentos"}
                    </h2>
                  </div>
                  <button
                    className="icon-button"
                    disabled={busy}
                    aria-label={
                      tab === "projects" ? "Novo projeto" : "Novo conhecimento"
                    }
                    onClick={() =>
                      tab === "projects" ? openProject() : openTool()
                    }
                  >
                    <Plus />
                  </button>
                </div>
                <p className="panel-description">
                  Use Exibir ou Ocultar para alterar a presença no site. Na
                  listagem, a alteração é salva imediatamente.
                </p>
                {tab === "projects" && <p className="panel-description">Arraste pela alça para ordenar. A nova ordem é salva ao soltar; também funciona pelo teclado.</p>}
                {tab === "tools" && <>
                  <div className="knowledge-list-filters">
                    <label><span><Search size={18} aria-hidden="true" />Buscar conhecimentos</span>
                      <input type="search" placeholder="Nome, ícone ou categoria…" value={knowledgeSearch}
                        onChange={event => setKnowledgeSearch(event.target.value)} />
                    </label>
                    <label><span><Tag size={18} aria-hidden="true" />Tipo de conhecimento</span>
                      <select value={knowledgeType} onChange={event => setKnowledgeType(event.target.value)}>
                        <option value="">Todos os tipos</option>
                        {knowledgeTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </label>
                    <button type="button" className="admin-secondary" onClick={() => { setKnowledgeSearch(""); setKnowledgeType(""); }}>Limpar filtros</button>
                  </div>
                  <p className="panel-description knowledge-list-count" role="status">{visibleTools.length} de {tools.length} conhecimento(s)</p>
                </>}
                <AdminItemCollection items={tab === "projects" ? displayedProjects : visibleTools} sortable={tab === "projects"}
                  disabled={busy || !orderAvailable} onReorder={items => saveSiteOrder({ projects_order: items.map(item => item.id) })}>
                  {(item, handle) => (
                    <div className="project-admin-item" key={item.id}>
                      <div className="admin-item-leading">
                        <div className="admin-item-visual">
                          {"title" in item ? (
                            item.logo_url ? (
                              <img
                                src={item.logo_url}
                                alt={"Logo de " + item.title}
                              />
                            ) : (
                              <FolderKanban />
                            )
                          ) : (
                            <TechnologyIcon
                              name={item.icon_name}
                              url={item.icon_url}
                              label={item.name || item.icon_name}
                            />
                          )}
                        </div>
                        <div className="admin-item-copy">
                          <strong>
                            {"title" in item
                              ? item.title
                              : item.name ||
                                item.icon_name ||
                                "Ícone personalizado"}
                          </strong>
                          <small>
                            {"eyebrow" in item ? `${projectGroupLabel(item.project_group)} · ${item.eyebrow}` : item.category} ·{" "}
                            {item.is_published
                              ? "Exibido no site"
                              : "Oculto do site"}
                          </small>
                        </div>
                      </div>
                      <div className="item-actions">
                        {handle}
                        <button
                          className="visibility-toggle"
                          disabled={busy}
                          aria-label={
                            (item.is_published ? "Ocultar " : "Exibir ") +
                            ("title" in item
                              ? item.title
                              : item.name || item.icon_name || "conhecimento")
                          }
                          onClick={() =>
                            toggle(tab as "projects" | "tools", item)
                          }
                        >
                          {item.is_published ? <Eye /> : <EyeOff />}
                          <span>
                            {item.is_published ? "Ocultar" : "Exibir"}
                          </span>
                        </button>
                        {"href" in item && item.href.trim() && (
                          <a
                            href={item.href}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={"Abrir " + item.title}
                          >
                            <ExternalLink />
                          </a>
                        )}
                        <button
                          disabled={busy}
                          aria-label={
                            "Editar " +
                            ("title" in item
                              ? item.title
                              : item.name || item.icon_name)
                          }
                          onClick={() =>
                            "title" in item ? openProject(item) : openTool(item)
                          }
                        >
                          <Pencil />
                        </button>
                        <button
                          disabled={busy}
                          aria-label={
                            "Excluir " +
                            ("title" in item
                              ? item.title
                              : item.name || item.icon_name)
                          }
                          onClick={() =>
                            remove(tab as "projects" | "tools", item.id)
                          }
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </div>
                  )}
                </AdminItemCollection>
                  {tab === "tools" && tools.length > 0 && visibleTools.length === 0 && (
                    <p className="empty-state">Nenhum conhecimento encontrado. Ajuste a busca ou o tipo selecionado.</p>
                  )}
                  {!(tab === "projects" ? projects : tools).length && (
                    <p className="empty-state">
                      Nenhum item cadastrado. Use o botão + para adicionar.
                    </p>
                  )}
              </section>
            )}
            {tab === "company" && (
              <Summary
                title="Perfil da empresa"
                edit={() => openProfile("company")}
              >
                <Info name="cnpj" label="CNPJ" value={company.cnpj} />
                {companyFields.map(([key, label]) => (
                  <Info
                    key={key}
                    name={key}
                    label={label}
                    value={company[key]}
                  />
                ))}
              </Summary>
            )}
            {tab === "developer" && (
              <Summary
                title="Perfil do desenvolvedor"
                edit={() => openProfile("developer")}
              >
                {developer.avatar_url && (
                  <img
                    className="summary-avatar"
                    src={developer.avatar_url}
                    alt={developer.full_name}
                  />
                )}
                {developerFields.map(([key, label]) => (
                  <Info
                    key={key}
                    name={key}
                    label={label}
                    value={developer[key]}
                  />
                ))}
              </Summary>
            )}
            {tab === "content" && (
              <Summary
                title="Textos do site"
                edit={() => openProfile("content")}
              >
                <Info name="projects_layout" label="Disposição dos projetos" value={content.projects_layout === "grid" ? "Blocos" : "Lista"} />
                {contentFields.map(([key, label]) => (
                  <Info
                    key={key}
                    name={key}
                    label={label}
                    value={content[key]}
                  />
                ))}
              </Summary>
            )}
          </>
        )}
      </main>
      {modal && (
        <Modal
          busy={busy}
          restoreFocusTo={modal === "projects" || modal === "tools" ? editorLauncher.current : undefined}
          title={
            modal === "projects"
              ? editing
                ? "Editar projeto"
                : "Novo projeto"
              : modal === "tools"
                ? editing
                  ? "Editar conhecimento"
                  : "Novo conhecimento"
                : modal === "company"
                  ? "Editar empresa"
                  : modal === "developer"
                    ? "Editar desenvolvedor"
                    : "Editar textos do site"
          }
          close={() => setModal(null)}
        >
          <form className="admin-form" onSubmit={save}>
            <fieldset disabled={busy}>
              {modal === "projects" && (
                <>
                  <Field name="category" label="Grupo do projeto">
                    <select value={resolveProjectGroup(projectForm.project_group)}
                      onChange={event => setProjectForm({ ...projectForm, project_group: event.target.value })}>
                      {projectGroups.map(group => <option key={group.value} value={group.value}>{group.label}</option>)}
                    </select>
                  </Field>
                  <div className="form-row">
                    <Field name="title" label="Título">
                      <input
                        value={projectForm.title}
                        onChange={(e) =>
                          setProjectForm({
                            ...projectForm,
                            title: e.target.value,
                          })
                        }
                        required
                      />
                    </Field>
                    <Field name="category" label="Categoria">
                      <select
                        value={projectForm.eyebrow}
                        onChange={(e) =>
                          setProjectForm({
                            ...projectForm,
                            eyebrow: e.target.value,
                          })
                        }
                      >
                        {categoryOptions(projectCategories, projects.map((project) => project.eyebrow), projectForm.eyebrow).map((category) => (
                          <option key={category} value={category}>{category || "Sem categoria"}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field name="description" label="Descrição">
                    <textarea
                      rows={4}
                      value={projectForm.description}
                      onChange={(e) =>
                        setProjectForm({
                          ...projectForm,
                          description: e.target.value,
                        })
                      }
                      required
                    />
                  </Field>
                  <ProjectTechnologyPicker tools={tools} value={projectForm.stack}
                    onChange={(stack) => setProjectForm((current) => ({ ...current, stack }))} />
                    <Field name="href" label="Link do projeto">
                      <input
                        type="url"
                        aria-describedby="project-link-help"
                        placeholder="Opcional"
                        value={projectForm.href}
                        onChange={(e) =>
                          setProjectForm({
                            ...projectForm,
                            href: e.target.value,
                          })
                        }
                      />
                    </Field>
                    <p id="project-link-help" className="field-hint">Deixe em branco para exibir o projeto sem link externo.</p>
                  <ImageUpload
                    label="Enviar logo do projeto"
                    url={projectForm.logo_url}
                    onUpload={(file) =>
                      upload(file, "projects", (url) =>
                        setProjectForm((current) => ({
                          ...current,
                          logo_url: url,
                        })),
                      )
                    }
                    onRemove={() =>
                      setProjectForm({ ...projectForm, logo_url: "" })
                    }
                  />
                  <Field name="tone" label="Cor do cartão">
                    <select
                      value={projectForm.tone}
                      onChange={(e) =>
                        setProjectForm({
                          ...projectForm,
                          tone: e.target.value as Project["tone"],
                        })
                      }
                    >
                      <option value="blue">Azul</option>
                      <option value="black">Preto</option>
                      <option value="white">Branco</option>
                    </select>
                  </Field>
                  <VisibilityControl
                    project
                    value={projectForm.is_published}
                    onChange={(value) =>
                      setProjectForm({ ...projectForm, is_published: value })
                    }
                  />
                </>
              )}
              {modal === "tools" && (
                <>
                  {!editing && <RegisteredKnowledge tools={tools} />}
                  <div className="form-row">
                    <Field name="name" label="Nome (opcional)">
                      <input
                        placeholder="Deixe vazio para exibir apenas o ícone"
                        value={toolForm.name}
                        onChange={(e) =>
                          setToolForm({ ...toolForm, name: e.target.value })
                        }
                      />
                    </Field>
                    <Field name="category" label="Categoria">
                      <select
                        value={toolForm.category}
                        onChange={(e) =>
                          setToolForm({ ...toolForm, category: e.target.value })
                        }
                      >
                        {categoryOptions(toolCategories, tools.map((tool) => tool.category), toolForm.category).map((category) => (
                          <option key={category} value={category}>{category || "Sem categoria"}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <IconPicker
                    tools={tools}
                    name={toolForm.icon_name}
                    url={toolForm.icon_url}
                    select={(name) =>
                      setToolForm({
                        ...toolForm,
                        icon_name: name,
                        icon_url: "",
                      })
                    }
                  />
                  <div className="selected-icon">
                    <div className="icon-preview">
                      <TechnologyIcon
                        name={toolForm.icon_name}
                        url={toolForm.icon_url}
                        label="Prévia do ícone selecionado"
                      />
                    </div>
                    <span>
                      {toolForm.icon_url
                        ? "Imagem personalizada"
                        : toolForm.icon_name}
                    </span>
                  </div>
                  <ImageUpload
                    label="Enviar imagem do conhecimento"
                    url={toolForm.icon_url}
                    onUpload={(file) =>
                      upload(file, "tools", (url) =>
                        setToolForm((current) => ({
                          ...current,
                          icon_url: url,
                        })),
                      )
                    }
                    onRemove={() => setToolForm({ ...toolForm, icon_url: "" })}
                  />
                  <VisibilityControl
                    value={toolForm.is_published}
                    onChange={(value) =>
                      setToolForm({ ...toolForm, is_published: value })
                    }
                  />
                </>
              )}
              {modal === "company" && (
                <>
                  <Field name="cnpj" label="CNPJ">
                    <div className="input-action">
                      <input
                        inputMode="numeric"
                        autoComplete="off"
                        value={companyForm.cnpj}
                        onChange={(e) =>
                          setCompanyForm({
                            ...companyForm,
                            cnpj: formatCnpj(e.target.value),
                          })
                        }
                      />
                      <button
                        type="button"
                        className="admin-secondary"
                        onClick={lookupCnpj}
                      >
                        <Search />
                        Consultar CNPJ
                      </button>
                    </div>
                  </Field>
                  <div className="form-row">
                    {companyFields.map(([key, label]) => (
                      <Field key={key} name={key} label={label}>
                        {key === "state" ? (
                          <select
                            value={companyForm.state}
                            onChange={(e) =>
                              setCompanyForm({
                                ...companyForm,
                                state: e.target.value,
                              })
                            }
                          >
                            <option value="">Selecione o estado</option>
                            {Object.entries(states).map(([uf, name]) => (
                              <option key={uf} value={uf}>
                                {name} ({uf})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={
                              key.includes("email")
                                ? "email"
                                : key.includes("url") || key === "website"
                                  ? "url"
                                  : key === "phone"
                                    ? "tel"
                                    : "text"
                            }
                            inputMode={
                              key === "zip_code" ? "numeric" : undefined
                            }
                            value={companyForm[key]}
                            onChange={(e) =>
                              setCompanyForm({
                                ...companyForm,
                                [key]:
                                  key === "phone"
                                    ? formatPhone(e.target.value)
                                    : key === "zip_code"
                                      ? formatCep(e.target.value)
                                      : e.target.value,
                              })
                            }
                          />
                        )}
                      </Field>
                    ))}
                  </div>
                </>
              )}
              {modal === "developer" && (
                <>
                  <ImageUpload
                    label="Enviar foto"
                    url={developerForm.avatar_url}
                    onUpload={(file) =>
                      upload(file, "profile", (url) =>
                        setDeveloperForm((current) => ({
                          ...current,
                          avatar_url: url,
                        })),
                      )
                    }
                    onRemove={() =>
                      setDeveloperForm({ ...developerForm, avatar_url: "" })
                    }
                  />
                  <div className="form-row">
                    {developerFields.map(([key, label]) => (
                      <Field key={key} name={key} label={label}>
                        {key === "bio" ? (
                          <textarea
                            rows={4}
                            placeholder="Sua bio será exibida na seção Sobre da página principal."
                            value={developerForm[key]}
                            onChange={(e) =>
                              setDeveloperForm({
                                ...developerForm,
                                [key]: e.target.value,
                              })
                            }
                          />
                        ) : (
                          <input
                            type={
                              key.includes("email")
                                ? "email"
                                : key.includes("url")
                                  ? "url"
                                  : key === "phone"
                                    ? "tel"
                                    : "text"
                            }
                            value={developerForm[key]}
                            onChange={(e) =>
                              setDeveloperForm({
                                ...developerForm,
                                [key]:
                                  key === "phone"
                                    ? formatPhone(e.target.value)
                                    : e.target.value,
                              })
                            }
                          />
                        )}
                      </Field>
                    ))}
                  </div>
                </>
              )}
              {modal === "content" && <>
                {!presentationAvailable && <p role="note">Título da aba e disposição dos projetos precisam de uma atualização do banco. Os demais textos continuam editáveis.</p>}
                <Field name="projects_layout" label="Disposição dos projetos">
                  <select aria-label="Disposição dos projetos" aria-describedby="project-layout-help" value={contentForm.projects_layout} onChange={(event) => setContentForm({ ...contentForm, projects_layout: event.target.value as ProjectLayout })}>
                    <option value="list">Lista</option>
                    <option value="grid">Blocos</option>
                  </select>
                  <small id="project-layout-help">Define a apresentação no site. Em telas pequenas, os blocos se ajustam a uma coluna.</small>
                </Field>
                {contentFields.map(([key, label]) => (
                  <Field key={key} name={key} label={label}>
                    {key.includes("title") ? (
                      <input
                        value={contentForm[key]}
                        maxLength={key === "page_title" ? 160 : undefined}
                        placeholder={key === "page_title" ? defaultPresentation.page_title : undefined}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            [key]: e.target.value,
                          })
                        }
                      />
                    ) : (
                      <textarea
                        rows={3}
                        value={contentForm[key]}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            [key]: e.target.value,
                          })
                        }
                      />
                    )}
                  </Field>
                ))}
              </>}
              <button className="admin-primary" type="submit">
                {busy ? <LoaderCircle className="spin" /> : <Save />}
                {busy ? "Aguarde…" : "Salvar alterações"}
              </button>
            </fieldset>
          </form>
        </Modal>
      )}
    </div>
  );
}
