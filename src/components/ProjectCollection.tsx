import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, Code2 } from "lucide-react";
import { parseProjectStack, technologyKey } from "../lib/projectTechnologies";
import { TechnologyIcon } from "./TechnologyIcon";
import { SortableList } from "./SortableList";
import "./ProjectCollection.css";

export type PublicProject = {
  id?: string;
  number: string;
  title: string;
  eyebrow: string;
  project_group?: string;
  description: string;
  stack: string;
  href: string;
  logo_url?: string;
  tone: "blue" | "black" | "white";
};

/** Fields shared with the public tools query and the knowledge picker. */
export type ProjectKnowledge = {
  id: string;
  name?: string | null;
  icon?: string | null;
  icon_name?: string | null;
  icon_url?: string | null;
};

export type ProjectCollectionProps = {
  projects: PublicProject[];
  layout: "list" | "grid";
  knowledge?: readonly ProjectKnowledge[];
  onReorder?: (next: PublicProject[]) => void;
  sortingDisabled?: boolean;
};

type LogoBounds = { x: number; y: number; width: number; height: number };
const fullLogoBounds: LogoBounds = { x: 0, y: 0, width: 1, height: 1 };

/** Measure only; render the original asset without re-encoding or recoloring it. */
function logoInkBounds(image: HTMLImageElement): LogoBounds {
  const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return fullLogoBounds;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let opaque = true;
  let whiteBorder = true;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      if (data[i + 3] < 250) opaque = false;
      if ((x === 0 || y === 0 || x === canvas.width - 1 || y === canvas.height - 1)
        && (data[i + 3] < 250 || Math.min(data[i], data[i + 1], data[i + 2]) < 248)) whiteBorder = false;
    }
  }
  // Never discard white ink from transparent or colored-background logos.
  const ignoreWhite = opaque && whiteBorder;
  let left = canvas.width, top = canvas.height, right = -1, bottom = -1;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      if (data[i + 3] <= 4 || (ignoreWhite && Math.min(data[i], data[i + 1], data[i + 2]) >= 245)) continue;
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x); bottom = Math.max(bottom, y);
    }
  }
  if (right < left || bottom < top) return fullLogoBounds;
  // Keep a safety margin for downsampling and anti-aliased edges.
  left = Math.max(0, left - 2); top = Math.max(0, top - 2);
  right = Math.min(canvas.width, right + 3); bottom = Math.min(canvas.height, bottom + 3);
  return { x: left / canvas.width, y: top / canvas.height,
    width: (right - left) / canvas.width, height: (bottom - top) / canvas.height };
}

function ProjectLogo({ url }: { url?: string }) {
  const imageRef = useRef<HTMLImageElement>(null);
  const probeRef = useRef<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [analysis, setAnalysis] = useState<"pending" | "complete" | "unavailable">("pending");
  const [dimensions, setDimensions] = useState({ width: 1, height: 1, bounds: fullLogoBounds });
  const measure = useCallback((image: HTMLImageElement) => {
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height) { setFailed(true); return; }
    if (probeRef.current || !url) return;
    setDimensions({ width, height, bounds: fullLogoBounds });
    // A separate anonymous probe keeps display working when the host denies CORS.
    const probe = new Image();
    probeRef.current = probe;
    probe.crossOrigin = "anonymous";
    probe.onload = () => {
      try {
        setDimensions({ width, height, bounds: logoInkBounds(probe) });
        setAnalysis("complete");
      } catch { setAnalysis("unavailable"); }
    };
    probe.onerror = () => setAnalysis("unavailable");
    probe.src = url;
  }, [url]);

  useEffect(() => {
    // A cached image can finish before React attaches its load listener.
    if (imageRef.current?.complete) measure(imageRef.current);
    return () => {
      if (probeRef.current) { probeRef.current.onload = null; probeRef.current.onerror = null; }
      probeRef.current = null;
    };
  }, [measure]);

  if (!url || failed) {
    return <span className="project-public-mark" aria-hidden="true"><Code2 size={20} /></span>;
  }

  const { bounds } = dimensions;
  const ratio = dimensions.width * bounds.width / (dimensions.height * bounds.height);
  return <span className={`project-public-logo-frame project-public-logo--${ratio >= 1.6 ? "wide" : "compact"}`}
    style={{ "--project-logo-ratio": ratio } as CSSProperties} data-logo-analysis={analysis} aria-hidden="true">
    <span className="project-public-logo-content">
      <img ref={imageRef} className="project-public-logo" src={url} alt=""
        style={{ width: `${100 / bounds.width}%`, height: `${100 / bounds.height}%`,
          left: `${-100 * bounds.x / bounds.width}%`, top: `${-100 * bounds.y / bounds.height}%` }}
        onLoad={event => measure(event.currentTarget)} onError={() => setFailed(true)} />
    </span>
  </span>;
}

export function ProjectCollection({ projects, layout, knowledge = [], onReorder, sortingDisabled = false }: ProjectCollectionProps) {
  const knowledgeByName = new Map<string, ProjectKnowledge>();
  for (const item of knowledge) {
    // Match the persisted label produced by ProjectTechnologyPicker, including
    // records with only an icon/upload. First match preserves picker semantics.
    const label = item.name?.trim() || item.icon_name?.trim() || item.icon?.trim()
      || `Ícone personalizado (${item.id.slice(-6)})`;
    const key = technologyKey(label);
    if (!knowledgeByName.has(key)) knowledgeByName.set(key, item);
  }

  const renderCard = (project: PublicProject) => {
    const href = project.href.trim();
    const Card = href ? "a" : "article";
    return (
    <Card
      className={`project-card ${project.tone}`}
      {...(href ? { href, target: href.startsWith("http") ? "_blank" : undefined, rel: "noreferrer" }
        : { "aria-label": project.title })}
    >
      <div className="project-top">
        <span>{project.number}</span>
        <span>{project.eyebrow}</span>
      </div>
      <div className="project-title">
        {/* Remount on URL changes so size/error state never leaks to a new upload. */}
        <ProjectLogo key={project.logo_url || ""} url={project.logo_url} />
        <h3>{project.title}</h3>
        {href && <ArrowUpRight size={26} aria-hidden="true" />}
      </div>
      <p>{project.description}</p>
      <span className="project-stack" role="group" aria-label="Tecnologias do projeto">
        {parseProjectStack(project.stack).map((label) => {
          const item = knowledgeByName.get(technologyKey(label));
          return <TechnologyIcon key={technologyKey(label)}
            name={item?.icon_name?.trim() || item?.icon?.trim() || label}
            url={item?.icon_url || undefined} label={label} />;
        })}
      </span>
    </Card>
    );
  };

  if (onReorder && projects.every((project): project is PublicProject & { id: string } => Boolean(project.id))) {
    return <SortableList
      items={projects}
      onReorder={onReorder}
      renderItem={(project, handle) => <>
        <div className="project-sort-handle">{handle}</div>
        {renderCard(project)}
      </>}
      getLabel={project => project.title}
      label="Projetos"
      disabled={sortingDisabled}
      className={`project-list project-layout-${layout}`}
      as="ul"
      itemClassName="project-collection-item"
    />;
  }

  return (
    <ul
      className={`project-list project-layout-${layout}`}
      data-layout={layout}
      aria-label="Projetos"
      role="list"
    >
      {projects.map((project) => (
        <li className="project-collection-item" key={project.id || project.number}>
          {renderCard(project)}
        </li>
      ))}
    </ul>
  );
}
