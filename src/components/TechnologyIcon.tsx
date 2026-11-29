import { useState } from "react";
import {
  Accessibility, Bot, Boxes, Braces, BrainCircuit, Cable, ChartNoAxesCombined,
  CircleHelp, Cloud, CloudCog, Code2, Coffee, Component, Cpu, Database,
  DatabaseBackup, FileSignature, Gauge, GitBranch, GitPullRequest,
  Globe, ImageOff, Layers, LayoutDashboard, Monitor, Server,
  KeyRound, Network, ScanText, SearchCheck, ShieldCheck, Smartphone,
  Terminal, TestTubeDiagonal, Webhook, Workflow, Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  siAngular, siAstro, siBun, siCss, siDeno, siDjango, siDocker, siDotnet,
  siExpress, siFastapi, siFigma, siFirebase, siGit, siGithub, siGitlab,
  siGo, siGraphql, siHtml5, siJavascript, siJest, siKubernetes, siLaravel,
  siLinux, siMongodb, siMysql, siNestjs, siNextdotjs, siNginx, siNodedotjs,
  siNpm, siPhp, siPostgresql, siPostman, siPrisma, siPython, siReact,
  siRedis, siRedux, siRust, siSass, siSpringboot, siSqlite, siSupabase,
  siSvelte, siTailwindcss, siTypescript, siVercel, siVite, siVitest,
  siVuedotjs, siWebpack, type SimpleIcon,
  siAnthropic, siApachemaven, siAxios, siCloudflare, siCloudflarepages,
  siCloudflareworkers, siDrizzle, siEslint, siFontawesome, siGithubactions,
  siHono, siHuggingface, siLucide, siN8n, siOllama, siOpentelemetry,
  siPnpm, siPrettier, siRadixui, siReactquery, siReactrouter, siResend,
  siSentry, siShadcnui, siSwagger, siTanstack, siTestinglibrary,
  siThreedotjs, siYarn, siZod,
  siBaseui, siDotenv, siIconify, siNodemon, siPostcss, siReacthookform,
  siSimpleicons, siSwc, siC, siFlask, siNumpy, siOctave, siPandas, siScikitlearn,
} from "simple-icons";
import oracleLogo from "./assets/oracle-original.svg";
import "./TechnologyIcon.css";

export type TechnologyIconProps = {
  name?: string;
  url?: string;
  label?: string;
};

const interfaceIcons: Record<string, LucideIcon> = {
  Code2, Braces, Cloud, Cpu, Database, GitBranch, Globe, Layers,
  LayoutDashboard, Monitor, Server, ShieldCheck, Smartphone, Terminal,
  Wrench, Workflow, Boxes,
};

// These are descriptive Lucide symbols, not vendor logos. Keep tool IDs stable
// even when Simple Icons has no official artwork for a dependency.
const toolIcons: Record<string, LucideIcon> = {
  Playwright: TestTubeDiagonal,
  PGlite: Database,
  Zustand: Braces,
  Java: Coffee,
  "Tesseract.js": ScanText,
  Recharts: ChartNoAxesCombined,
  Sonner: Component,
  Nitro: Server,
  Tiptap: Braces,
  "dnd-kit": Component,
  jsdom: Code2,
  // The manifests declare junit:junit, so a JUnit 5 logo would be misleading.
  JUnit: TestTubeDiagonal,
  Gson: Braces,
  Jackson: Braces,
  Jersey: Cable,
  OSGi: Boxes,
  OkHttp: Network,
  Okio: Layers,
  "Bouncy Castle": ShieldCheck,
  Sankhya: LayoutDashboard,
  JAPE: Database,
  "pdf-parse": ScanText,
  Multer: Server,
  xml2js: Code2,
  "html5-qrcode": ScanText,
  "Embla Carousel": Component,
  "React DayPicker": LayoutDashboard,
  "React Resizable Panels": LayoutDashboard,
  "React Easy Crop": Component,
  "Pluggy Connect": Cable,
  Vaul: Component,
  cmdk: Terminal,
  "date-fns": Code2,
  CORS: ShieldCheck,
  "Java Servlet": Server,
  EJB: Boxes,
  "Joda-Time": Code2,
  "Apache Commons": Wrench,
  "React Simple Icons": Component,
  GitNexus: GitBranch,
};

const skillIcons: Record<string, LucideIcon> = {
  "IA · Inteligência artificial": BrainCircuit,
  "Agentes de IA": Bot,
  "Automação de processos": Workflow,
  "APIs REST e integrações": Cable,
  "Webhooks e eventos": Webhook,
  "Testes automatizados": TestTubeDiagonal,
  "Segurança de aplicações": ShieldCheck,
  "Autenticação e autorização": KeyRound,
  "Nuvem e infraestrutura": CloudCog,
  "Engenharia de dados": Database,
  "Análise de dados": ChartNoAxesCombined,
  "Backup e recuperação de dados": DatabaseBackup,
  "Redes e sistemas distribuídos": Network,
  "Performance e observabilidade": Gauge,
  "Acessibilidade digital": Accessibility,
  "OCR · Reconhecimento de texto": ScanText,
  "Assinatura digital": FileSignature,
  "CI/CD · Integração e entrega contínuas": GitPullRequest,
  "Design de componentes": Component,
  "SEO · Otimização de busca": SearchCheck,
};

const brandIcons: Record<string, SimpleIcon> = {
  Vite: siVite,
  "Node.js": siNodedotjs,
  React: siReact,
  TypeScript: siTypescript,
  Supabase: siSupabase,
  Docker: siDocker,
  Git: siGit,
  Figma: siFigma,
  PostgreSQL: siPostgresql,
  Python: siPython,
  C: siC,
  Flask: siFlask,
  NumPy: siNumpy,
  pandas: siPandas,
  "scikit-learn": siScikitlearn,
  "GNU Octave": siOctave,
  JavaScript: siJavascript,
  Angular: siAngular,
  "Vue.js": siVuedotjs,
  Svelte: siSvelte,
  "Next.js": siNextdotjs,
  Astro: siAstro,
  HTML5: siHtml5,
  CSS: siCss,
  "Tailwind CSS": siTailwindcss,
  Sass: siSass,
  Redux: siRedux,
  Bun: siBun,
  Deno: siDeno,
  npm: siNpm,
  Express: siExpress,
  NestJS: siNestjs,
  Django: siDjango,
  FastAPI: siFastapi,
  PHP: siPhp,
  Laravel: siLaravel,
  Go: siGo,
  Rust: siRust,
  ".NET": siDotnet,
  "Spring Boot": siSpringboot,
  MySQL: siMysql,
  SQLite: siSqlite,
  MongoDB: siMongodb,
  Redis: siRedis,
  Prisma: siPrisma,
  GraphQL: siGraphql,
  Firebase: siFirebase,
  GitHub: siGithub,
  GitLab: siGitlab,
  Kubernetes: siKubernetes,
  Linux: siLinux,
  NGINX: siNginx,
  Vercel: siVercel,
  Postman: siPostman,
  Jest: siJest,
  Vitest: siVitest,
  Webpack: siWebpack,
  Lucide: siLucide,
  "Font Awesome": siFontawesome,
  TanStack: siTanstack,
  "TanStack Query": siReactquery,
  "React Router": siReactrouter,
  "Radix UI": siRadixui,
  "shadcn/ui": siShadcnui,
  Zod: siZod,
  Hono: siHono,
  Cloudflare: siCloudflare,
  "Cloudflare Workers": siCloudflareworkers,
  "Cloudflare Pages": siCloudflarepages,
  "Three.js": siThreedotjs,
  "Testing Library": siTestinglibrary,
  ESLint: siEslint,
  Prettier: siPrettier,
  "Apache Maven": siApachemaven,
  Swagger: siSwagger,
  Resend: siResend,
  Axios: siAxios,
  "GitHub Actions": siGithubactions,
  pnpm: siPnpm,
  Yarn: siYarn,
  Drizzle: siDrizzle,
  Sentry: siSentry,
  OpenTelemetry: siOpentelemetry,
  n8n: siN8n,
  Ollama: siOllama,
  "Hugging Face": siHuggingface,
  Anthropic: siAnthropic,
  "React Hook Form": siReacthookform,
  "Base UI": siBaseui,
  Iconify: siIconify,
  SWC: siSwc,
  PostCSS: siPostcss,
  Nodemon: siNodemon,
  dotenv: siDotenv,
  "Simple Icons": siSimpleicons,
};

/** Stable names for persisted icon_name values and visual picker groups. */
export const technologyIcons: { name: string; category: string }[] = [
  ...Object.keys(interfaceIcons).map((name) => ({ name, category: "Interface" })),
  ...[...Object.keys(brandIcons), "Oracle"].map((name) => ({
    name,
    category: "Marcas de tecnologia",
  })),
  ...Object.keys(toolIcons).map((name) => ({ name, category: "Ferramentas · Símbolos Lucide" })),
  ...Object.keys(skillIcons).map((name) => ({ name, category: "Habilidades" })),
];

const normalize = (name: string) => name.normalize("NFD")
  .replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const canonicalNames = new Map(technologyIcons.map(({ name }) => [normalize(name), name]));
const aliases: Record<string, string> = {
  js: "JavaScript", ts: "TypeScript", node: "Node.js", nodedotjs: "Node.js",
  reactjs: "React", vue: "Vue.js", vuedotjs: "Vue.js", nextjs: "Next.js",
  nextdotjs: "Next.js", postgres: "PostgreSQL", html: "HTML5", css3: "CSS",
  tailwind: "Tailwind CSS", dotnet: ".NET", golang: "Go", code: "Code2",
  lucidereact: "Lucide", fontawesome: "Font Awesome", fa: "Font Awesome",
  reactquery: "TanStack Query", tanstackreactquery: "TanStack Query",
  radix: "Radix UI", shadcn: "shadcn/ui", three: "Three.js", threedotjs: "Three.js",
  maven: "Apache Maven", swaggerui: "Swagger", pglite: "PGlite",
  electricsqlpglite: "PGlite", playwrighttest: "Playwright",
  tesseract: "Tesseract.js", huggingface: "Hugging Face",
  ia: "IA · Inteligência artificial", ai: "IA · Inteligência artificial",
  braincircuit: "IA · Inteligência artificial", bot: "Agentes de IA",
  automacao: "Automação de processos", api: "APIs REST e integrações",
  rest: "APIs REST e integrações", webhook: "Webhooks e eventos",
  testes: "Testes automatizados", testing: "Testes automatizados",
  seguranca: "Segurança de aplicações", security: "Segurança de aplicações",
  auth: "Autenticação e autorização", nuvem: "Nuvem e infraestrutura",
  dados: "Engenharia de dados", ocr: "OCR · Reconhecimento de texto",
  cicd: "CI/CD · Integração e entrega contínuas", seo: "SEO · Otimização de busca",
  reacthookform: "React Hook Form", hookform: "React Hook Form", rhf: "React Hook Form",
  baseui: "Base UI", dnd: "dnd-kit", junit4: "JUnit", googlecodegson: "Gson",
  jacksondatabind: "Jackson", jerseyclient: "Jersey", jerseyserver: "Jersey",
  osgicore: "OSGi", okhttp3: "OkHttp", bcprov: "Bouncy Castle",
  sankhyajape: "JAPE", pdfparse: "pdf-parse", qrcode: "html5-qrcode",
  qr: "html5-qrcode", embla: "Embla Carousel", reactdaypicker: "React DayPicker",
  reactresizablepanels: "React Resizable Panels", reacteasycrop: "React Easy Crop",
  reactpluggyconnect: "Pluggy Connect", servlet: "Java Servlet",
  commonslang3: "Apache Commons", commonscodec: "Apache Commons",
  iconspackreactsimpleicons: "React Simple Icons",
};

/** Resolve persisted names and aliases using only the catalog's own entries. */
export function canonicalTechnologyName(name: string): string | undefined {
  const key = normalize(name);
  return canonicalNames.get(key)
    ?? (Object.hasOwn(aliases, key) ? aliases[key] : undefined);
}

/** Search labels and compatible aliases without accents, spacing or punctuation. */
export function technologyMatchesQuery(name: string, query: string): boolean {
  const normalizedName = normalize(name);
  const normalizedQuery = normalize(query);
  if (!normalizedQuery || normalizedName.includes(normalizedQuery)) return true;
  const canonical = canonicalTechnologyName(name);
  return Boolean(canonical && (normalize(canonical).includes(normalizedQuery)
    || Object.entries(aliases).some(([alias, target]) =>
      target === canonical && normalize(alias).includes(normalizedQuery))));
}

// Outline pale artwork itself instead of adding a contrasting rectangular tile.
function brandNeedsOutline(hex: string): boolean {
  const channels = hex.match(/.{2}/g)!.map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  return 1.05 / (luminance + 0.05) < 2;
}

/** URL takes precedence; missing/unknown names render an explicit help icon. */
export function TechnologyIcon({ name, url, label }: TechnologyIconProps) {
  const canonical = canonicalTechnologyName(name ?? "");
  const accessibleLabel = label?.trim() || canonical || name?.trim() || "Ícone";
  const source = url?.trim() || (canonical === "Oracle" ? oracleLogo : undefined);

  if (source) {
    // Remount when the URL changes so a failed image does not poison the next one.
    return <TechnologyImage key={source} source={source} label={accessibleLabel} />;
  }

  const brand = canonical && Object.hasOwn(brandIcons, canonical) ? brandIcons[canonical] : undefined;
  const Icon = canonical && Object.hasOwn(interfaceIcons, canonical) ? interfaceIcons[canonical]
    : canonical && Object.hasOwn(toolIcons, canonical) ? toolIcons[canonical]
    : canonical && Object.hasOwn(skillIcons, canonical) ? skillIcons[canonical] : CircleHelp;
  const description = canonical ? accessibleLabel : `${accessibleLabel}: ícone não encontrado`;
  return (
    <span className="technology-icon" role="img" aria-label={description} title={description}>
      {brand ? (
        <svg className={`technology-icon__graphic${brandNeedsOutline(brand.hex) ? " technology-icon__graphic--outlined" : ""}`} viewBox="0 0 24 24" width={32} height={32} aria-hidden="true" focusable="false">
          <path fill={`#${brand.hex}`} d={brand.path} />
        </svg>
      ) : <Icon className="technology-icon__graphic" size={32} aria-hidden="true" focusable="false" />}
    </span>
  );
}

function TechnologyImage({ source, label }: { source: string; label: string }) {
  const [failed, setFailed] = useState(false);
  const description = failed ? `${label}: imagem indisponível` : label;
  return (
    <span className="technology-icon technology-icon--image" role="img" aria-label={description} title={description}>
      {failed ? (
        <ImageOff className="technology-icon__graphic" size={32} aria-hidden="true" focusable="false" />
      ) : (
        <img className="technology-icon__graphic" src={source} alt="" aria-hidden="true" width={32} height={32} onError={() => setFailed(true)} />
      )}
    </span>
  );
}
