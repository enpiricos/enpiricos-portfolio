import { useState, type CSSProperties } from "react";
import {
  Boxes, Braces, CircleHelp, Cloud, Code2, Cpu, Database, GitBranch,
  Globe, ImageOff, Layers, LayoutDashboard, Monitor, Server,
  ShieldCheck, Smartphone, Terminal, Workflow, Wrench,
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
};

/** Stable names for persisted icon_name values and visual picker groups. */
export const technologyIcons: { name: string; category: string }[] = [
  ...Object.keys(interfaceIcons).map((name) => ({ name, category: "Interface" })),
  ...[...Object.keys(brandIcons), "Oracle"].map((name) => ({
    name,
    category: "Marcas de tecnologia",
  })),
];

const normalize = (name: string) => name.trim().toLowerCase().replace(/[.\s_-]/g, "");
const canonicalNames = new Map(technologyIcons.map(({ name }) => [normalize(name), name]));
const aliases: Record<string, string> = {
  js: "JavaScript", ts: "TypeScript", node: "Node.js", nodedotjs: "Node.js",
  reactjs: "React", vue: "Vue.js", vuedotjs: "Vue.js", nextjs: "Next.js",
  nextdotjs: "Next.js", postgres: "PostgreSQL", html: "HTML5", css3: "CSS",
  tailwind: "Tailwind CSS", dotnet: ".NET", golang: "Go", code: "Code2",
};

// Pick the surface with greater contrast while preserving the official brand color.
function brandBackground(hex: string): string {
  const channels = hex.match(/.{2}/g)!.map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  return luminance > 0.179 ? "#111827" : "#ffffff";
}

/** URL takes precedence; missing/unknown names render an explicit help icon. */
export function TechnologyIcon({ name, url, label }: TechnologyIconProps) {
  const normalized = normalize(name ?? "");
  const canonical = canonicalNames.get(normalized)
    ?? (Object.hasOwn(aliases, normalized) ? aliases[normalized] : undefined);
  const accessibleLabel = label?.trim() || canonical || name?.trim() || "Ícone";
  const source = url?.trim() || (canonical === "Oracle" ? oracleLogo : undefined);

  if (source) {
    // Remount when the URL changes so a failed image does not poison the next one.
    return <TechnologyImage key={source} source={source} label={accessibleLabel} />;
  }

  const brand = canonical && Object.hasOwn(brandIcons, canonical) ? brandIcons[canonical] : undefined;
  const Icon = canonical && Object.hasOwn(interfaceIcons, canonical) ? interfaceIcons[canonical] : CircleHelp;
  const description = canonical ? accessibleLabel : `${accessibleLabel}: ícone não encontrado`;
  const style = brand ? {
    "--technology-icon-background": brandBackground(brand.hex),
  } as CSSProperties : undefined;

  return (
    <span className="technology-icon" role="img" aria-label={description} title={description} style={style}>
      {brand ? (
        <svg className="technology-icon__graphic" viewBox="0 0 24 24" width={32} height={32} aria-hidden="true" focusable="false">
          <path fill={`#${brand.hex}`} d={brand.path} />
        </svg>
      ) : <Icon className="technology-icon__graphic" size={32} aria-hidden="true" focusable="false" />}
    </span>
  );
}

function TechnologyImage({ source, label }: { source: string; label: string }) {
  const [failed, setFailed] = useState(false);
  const description = failed ? `${label}: imagem indisponível` : label;
  const style = !failed && source === oracleLogo
    ? { "--technology-icon-background": "#ffffff" } as CSSProperties
    : undefined;

  return (
    <span className="technology-icon technology-icon--image" role="img" aria-label={description} title={description} style={style}>
      {failed ? (
        <ImageOff className="technology-icon__graphic" size={32} aria-hidden="true" focusable="false" />
      ) : (
        <img className="technology-icon__graphic" src={source} alt="" aria-hidden="true" width={32} height={32} onError={() => setFailed(true)} />
      )}
    </span>
  );
}
