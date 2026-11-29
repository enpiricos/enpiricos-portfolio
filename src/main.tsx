import { createRoot } from "react-dom/client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Menu,
  X,
} from "lucide-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faGithub,
  faInstagram,
  faLinkedin,
} from "@fortawesome/free-brands-svg-icons";
import "./styles.css";
import AdminApp from "./admin";
import { supabase } from "./lib/supabase";
import { hasRecoveryCallback } from "./lib/authRecovery";
import { TechnologyIcon } from "./components/TechnologyIcon";
import { BuildVersion } from "./components/BuildVersion";
import type { PublicProject } from "./components/ProjectCollection";
import { ProjectGroups } from "./components/ProjectGroups";
import { SitePresentation } from "./components/SitePresentation";
import type { ProjectLayout } from "./lib/sitePresentation";
import { OrderedSections } from "./components/OrderedSections";
import { ClientsSection, type Client } from "./components/ClientsSection";
import { ExperienceSection, type Experience } from "./components/ExperienceSection";
import { ProcessSection } from "./components/ProcessSection";
import { ContactBrief } from "./components/ContactBrief";
import { EducationSection } from "./components/EducationSection";
import { isEducation, type Education } from "./lib/education";
import { orderProjects, type SiteOrder } from "./lib/siteOrder";
import { experienceInterval } from "./lib/experienceDuration";
import { shuffleItems } from "./lib/shuffle";
import { VisualLayoutEditor, type LayoutEditingControls } from "./components/VisualLayoutEditor";
import { defaultProcessSteps, resolveProcessSteps, type ProcessStep } from "./lib/processSteps";
import { resolveExperienceMilestones } from "./lib/experienceMilestones";

type Project = PublicProject;
type Profile = {
  show_projects: boolean;
  full_name: string;
  role: string;
  bio: string;
  phone: string;
  github_url: string;
  linkedin_url: string;
  instagram_url: string;
  avatar_url: string;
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
type Tool = {
  id: string;
  name?: string | null;
  category: string;
  icon?: string | null;
  icon_name?: string | null;
  icon_url?: string | null;
  sort_order: number;
};
type PublicCompany = { cnpj: string; state: string };
const stateNames: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

function ToolsMarquee({ tools }: { tools: Tool[] }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const sequenceRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ repeats: 1, distance: 1 });

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const sequence = sequenceRef.current;
    if (!viewport || !sequence) return;
    const measure = () => {
      const width = sequence.getBoundingClientRect().width;
      if (!width) return;
      // Each identical half must cover the viewport throughout the whole cycle.
      const repeats = Math.ceil(viewport.clientWidth / width) + 1;
      const distance = repeats * width;
      setLayout((previous) =>
        previous.repeats === repeats && previous.distance === distance
          ? previous
          : { repeats, distance },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(sequence);
    return () => observer.disconnect();
  }, [tools]);

  return (
    <div
      className="tools-marquee"
      ref={viewportRef}
      role="region"
      aria-label="Conhecimentos"
    >
      <div
        className="tools-track"
        style={
          { "--tools-duration": `${layout.distance / 55}s` } as CSSProperties
        }
      >
        {[0, 1].map((group) => (
          <div
            className="tools-group"
            key={group}
            aria-hidden={group === 1 || undefined}
          >
            {Array.from({ length: layout.repeats }, (_, repeat) => (
              <div
                className="tools-sequence"
                key={repeat}
                ref={group === 0 && repeat === 0 ? sequenceRef : undefined}
                role="list"
                aria-hidden={repeat > 0 || undefined}
              >
                {tools.map((tool) => {
                  const name = tool.name?.trim();
                  const iconName =
                    tool.icon_name?.trim() || tool.icon?.trim() || name;
                  const label = name || iconName || tool.category || "Conhecimento";
                  return (
                    <div
                      className="tool-item"
                      role="listitem"
                      key={tool.id}
                      aria-label={label}
                      title={label}
                    >
                      <span className="tool-icon" aria-hidden="true">
                        <TechnologyIcon
                          name={iconName}
                          url={tool.icon_url || undefined}
                          label={name || iconName}
                        />
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const fallbackProfile: Profile = {
  show_projects: false,
  full_name: "Eliseu Rodrigues Guimarães Costa",
  role: "Engenheiro de software",
  bio: "",
  phone: "",
  github_url: "https://github.com/enpiricos",
  linkedin_url: "",
  instagram_url: "",
  avatar_url: "",
  hero_kicker: "",
  hero_title: "Ideias fortes merecem tecnologia.",
  hero_lede:
    "Eu construo produtos digitais que conectam estratégia, engenharia e pessoas.",
  about_title: "Engenharia com visão de produto.",
  about_text_one:
    "Sou Eliseu, engenheiro de software. Trabalho na interseção entre tecnologia, produto e pessoas para transformar problemas complexos em experiências simples.",
  about_text_two:
    "Do primeiro esboço ao deploy, penso em sistemas que fazem sentido para quem usa e para quem mantém. Código é ferramenta; impacto é o objetivo.",
  process_title: "Clareza antes do código.",
  process_text:
    "Um processo simples para transformar problemas complexos em produtos que funcionam.",
  contact_title: "Tem uma ideia? Vamos tirar do papel.",
  contact_text:
    "Conte o que você está construindo e vamos pensar juntos nos próximos passos.",
};

function App({ projectLayout, order, editor }: { projectLayout: ProjectLayout; order: SiteOrder; editor?: LayoutEditingControls | null }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profile, setProfile] = useState<Profile>(fallbackProfile);
  const [company, setCompany] = useState<PublicCompany>({
    cnpj: "",
    state: "",
  });
  const [projects, setProjects] = useState<Project[]>([]);
  const [tools, setTools] = useState<Tool[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [education, setEducation] = useState<Education[]>([]);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [experienceTotalDays, setExperienceTotalDays] = useState<number | null>(null);
  const [milestones, setMilestones] = useState<ReturnType<typeof resolveExperienceMilestones>>([]);
  const [processSteps, setProcessSteps] = useState<ProcessStep[]>([]);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    if (!supabase) return;
    // Aggregate only: hidden companies, roles, descriptions and dates stay private.
    void Promise.resolve(supabase.rpc("get_experience_total_days"))
      .then(({ data, error }) => { if (!error && Number.isSafeInteger(data) && data >= 0) setExperienceTotalDays(data); }).catch(() => {});
    void Promise.resolve(supabase.rpc("get_experience_milestones"))
      .then(({ data, error }) => { if (!error) setMilestones(resolveExperienceMilestones(data)); }).catch(() => {});
    // Separate query keeps older schemas and the other site texts working.
    void Promise.resolve(supabase.from("site_content").select("process_steps").eq("id", "main").maybeSingle())
      .then(({ data, error }) => setProcessSteps(!error && data ? resolveProcessSteps(data.process_steps) : defaultProcessSteps))
      .catch(() => setProcessSteps(defaultProcessSteps));
    // Optional new tables fail closed without interrupting existing sections.
    void Promise.resolve(supabase.from("education").select("id,kind,title,institution,description,year,logo_url,certificate_url,is_published,created_at")
      .eq("is_published", true).order("created_at").order("id"))
      .then(({ data, error }) => { if (!error && Array.isArray(data)) setEducation(data.filter(isEducation).filter(item => item.is_published)); }).catch(() => {});
    void (async () => {
      const result = await supabase!.from("clients").select("id,name,description,website,logo_url,is_published,allow_click,sort_order,created_at").eq("is_published", true).order("created_at").order("id");
      if (!result.error && result.data) setClients(result.data as Client[]);
      else if (result.error?.code === "42703") {
        // During schema rollout keep logos visible, never infer permission from a URL.
        const legacy = await supabase!.from("clients").select("id,name,description,website,logo_url,is_published,sort_order,created_at").eq("is_published", true).order("created_at").order("id");
        if (!legacy.error && legacy.data) setClients(legacy.data.map(client => ({ ...client, allow_click: false })) as Client[]);
      }
    })().catch(() => {});
    void Promise.resolve(supabase.from("experiences").select("id,company,role,description,start_date,end_date,is_published,created_at").eq("is_published", true).order("start_date", { ascending: false }).order("id"))
      .then(({ data, error }) => { if (!error && data) setExperiences(data as Experience[]); }).catch(() => {});
    Promise.all([
      supabase
        .from("company_profile")
        .select("cnpj, state")
        .eq("id", "main")
        .maybeSingle(),
      supabase
        .from("developer_profile")
        .select(
          "full_name, role, bio, phone, avatar_url, github_url, linkedin_url, instagram_url",
        )
        .eq("id", "main")
        .maybeSingle(),
      supabase
        .from("site_content")
        .select(
          "show_projects, hero_kicker, hero_title, hero_lede, about_title, about_text_one, about_text_two, process_title, process_text, contact_title, contact_text",
        )
        .eq("id", "main")
        .maybeSingle(),
      (async () => {
        const columns = "id, title, eyebrow, description, stack, href, logo_url, tone, sort_order";
        const query = (fields: string) => supabase!.from("projects").select(fields)
          .eq("is_published", true).order("created_at", { ascending: true }).order("id", { ascending: true });
        const result = await query(columns + ", project_group");
        // Keep existing projects available during a rolling schema deployment.
        if (result.error && ["42703", "PGRST204"].includes(result.error.code)
          && result.error.message.includes("project_group")) return query(columns);
        return result;
      })(),
      supabase
        .from("tools")
        .select("id, name, category, icon, icon_name, icon_url, sort_order")
        .eq("is_published", true)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true }),
    ]).then(
      ([
        companyResult,
        developerResult,
        contentResult,
        projectResult,
        toolsResult,
      ]) => {
        const developer = developerResult.data ?? {};
        const content = contentResult.data ?? {};
        if (companyResult.data) setCompany(companyResult.data);
        if (developerResult.data || contentResult.data)
          setProfile({
            ...fallbackProfile,
            ...developer,
            ...content,
            show_projects: !contentResult.error && contentResult.data?.show_projects === true,
          });
        if (projectResult.data)
          setProjects(
            (projectResult.data as unknown as Project[]).map((item, index) => ({
              ...item,
              number: String(index + 1).padStart(2, "0"),
            })) as Project[],
          );
        // Shuffle once per fetch, never while rendering the marquee's copies.
        if (toolsResult.data) setTools(shuffleItems(toolsResult.data as Tool[]));
      },
    ).catch(() => setProfile(fallbackProfile));
  }, []);

  const aboutBio = (profile.bio ?? "").trim();
  const aboutTexts = [profile.about_text_one, profile.about_text_two]
    .map((text) => (text ?? "").trim())
    .filter(Boolean);
  const socials = [
    profile.github_url && {
      href: profile.github_url,
      label: "GitHub",
      icon: <FontAwesomeIcon icon={faGithub} />,
    },
    profile.linkedin_url && {
      href: profile.linkedin_url,
      label: "LinkedIn",
      icon: <FontAwesomeIcon icon={faLinkedin} />,
    },
    profile.instagram_url && {
      href: profile.instagram_url,
      label: "Instagram",
      icon: <FontAwesomeIcon icon={faInstagram} />,
    },
  ].filter(Boolean) as { href: string; label: string; icon: React.ReactNode }[];
  const state =
    stateNames[company.state.trim().toUpperCase()] || company.state.trim();
  const visibleSections = order.sections_order.filter(id => !["apresentacao", "conhecimentos"].includes(id)
    && (id !== "formacao" || education.length > 0)
    && (id !== "projetos" || profile.show_projects)
    && (id !== "clientes" || clients.length > 0)
    && (id !== "experiencias" || (experienceTotalDays ?? 0) > 0 || milestones.length > 0 || experiences.some(item => item.is_published && experienceInterval(item))));

  return (
    <div className="site-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Enpiricos — início">
          <img src="/brand/enpiricos-logo.svg" alt="enpiricos" />
        </a>
        <button
          className="menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Abrir menu"
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav className={menuOpen ? "nav-links open" : "nav-links"}>
          {visibleSections.map(id => <a key={id} className={id === "contato" ? "nav-cta" : undefined} href={`#${id}`} onClick={closeMenu}>
            {({ sobre: "Sobre", formacao: "Formação", projetos: "Projetos", processo: "Processo", clientes: "Clientes", experiencias: "Experiências", contato: "Vamos conversar" } as Record<string, string>)[id]}
            {id === "contato" && <ArrowUpRight size={16} />}
          </a>)}
        </nav>
      </header>
      <main id="top">
        <OrderedSections order={order.sections_order} onReorder={editor?.reorderSections} disabled={editor?.disabled}>
        <section id="apresentacao" className="hero">
          <div className="hero-copy">
            <h1>
              {profile.hero_title.split(" ").slice(0, 2).join(" ")}
              <br />
              <span>{profile.hero_title.split(" ").slice(2, 4).join(" ")}</span>
              <br />
              {profile.hero_title.split(" ").slice(4).join(" ")}
            </h1>
            <p className="hero-lede">{profile.hero_lede}</p>
            <div className="hero-actions">
              {profile.show_projects && (
                <a className="button button-blue" href="#projetos">
                  Conheça meus projetos <ArrowUpRight size={17} />
                </a>
              )}
              <a className="quiet-link" href="#sobre">
                Sobre mim <ArrowDownRight size={17} />
              </a>
            </div>
          </div>
          <div
            className="hero-panel"
            aria-label="Enpiricos — tecnologia com propósito"
          >
            <img
              src="/brand/enpiricos-logo-branca.svg"
              alt="enpiricos"
              className="hero-logo"
            />
            <div className="panel-grid" />
            <div className="panel-symbol">
              <img src="/brand/enpiricos-simbolo.svg" alt="" />
            </div>
            <div className="panel-caption">
              <span>01</span>
              <span>ideia → impacto</span>
            </div>
          </div>
        </section>
        <div id="conhecimentos">
        <div className="brand-line">
          <span>enpiricos</span>
          <span className="line" />
          <span>software com propósito</span>
          <span className="brand-dot">✳</span>
          <span>tecnologia que resolve</span>
        </div>
        {tools.length > 0 && <ToolsMarquee tools={tools} />}
        </div>
        <section id="sobre" className="about page-section">
          <div className="about-content">
            <div className="about-profile-card">
              <div className="about-portrait">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt={profile.full_name} />
                ) : (
                  <img src="/brand/enpiricos-simbolo.svg" alt="Enpiricos" />
                )}
              </div>
              <div>
                <strong>{profile.full_name}</strong>
                <span>{profile.role}</span>
              </div>
            </div>
            <h2>
              {profile.about_title.split(" ").slice(0, 2).join(" ")}
              <br />
              <span>{profile.about_title.split(" ").slice(2).join(" ")}</span>
            </h2>
            {(aboutBio || aboutTexts.length > 0) && (
              <div className="about-body">
                {aboutBio && <p className="developer-bio">{aboutBio}</p>}
                {aboutTexts.map((text, index) => <p key={index}>{text}</p>)}
              </div>
            )}
          </div>
        </section>
        <EducationSection id="formacao" education={education} />
        <ClientsSection id="clientes" clients={clients} />
        {profile.show_projects && (
          <section id="projetos" className="projects page-section">
            <div className="projects-content">
              <div className="section-intro">
                <h2>
                  Feito para
                  <br />
                  <span>funcionar.</span>
                </h2>
                <p>Alguns projetos que mostram como penso, construo e entrego.</p>
              </div>
              <ProjectGroups projects={orderProjects(projects, order.projects_order).map((project, index) => ({ ...project, number: String(index + 1).padStart(2, "0") }))} layout={projectLayout} knowledge={tools} onReorder={editor ? items => editor.reorderProjects(items.flatMap(item => item.id ? [item.id] : [])) : undefined} sortingDisabled={editor?.disabled} />
            </div>
          </section>
        )}
        <ExperienceSection id="experiencias" experiences={experiences} totalDays={experienceTotalDays} milestones={milestones} />
        <ProcessSection id="processo" title={profile.process_title} text={profile.process_text} steps={processSteps} />
        <section id="contato" className="contact page-section">
          <div className="contact-content">
            <div className="contact-intro">
              <img
                src="/brand/enpiricos-logo-branca.svg"
                alt="enpiricos"
                className="contact-logo"
              />
              <h2>{profile.contact_title}</h2>
              <p className="contact-copy">{profile.contact_text}</p>
              <div className="contact-details">
                {company.cnpj && <span>CNPJ {company.cnpj}</span>}
                {state && <span>De {state} para o mundo!</span>}
              </div>
            </div>
            <ContactBrief phone={profile.phone ?? ""} />
          </div>
        </section>
        </OrderedSections>
      </main>
      <footer className="footer">
        <span>© 2026 enpiricos</span>
        <span>
          Feito com curiosidade e código.{" "}
          <BuildVersion />
        </span>
        <div className="socials">
          {socials.map((social) => (
            <a
              href={social.href}
              aria-label={social.label}
              key={social.label}
              target={social.href.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
            >
              {social.icon}
            </a>
          ))}
        </div>
      </footer>
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
const isAdmin = window.location.pathname.replace(/\/+$/, "") === "/admin" || hasRecoveryCallback();
root.render(<SitePresentation>{(settings) => isAdmin ? <AdminApp /> : <VisualLayoutEditor settings={settings}>{editor => <App projectLayout={settings.projects_layout} order={editor?.order ?? settings} editor={editor} />}</VisualLayoutEditor>}</SitePresentation>);
