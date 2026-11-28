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

  const renderCard = (project: PublicProject) => (
    <a
      className={`project-card ${project.tone}`}
      href={project.href}
      target={project.href.startsWith("http") ? "_blank" : undefined}
      rel="noreferrer"
    >
      <div className="project-top">
        <span>{project.number}</span>
        <span>{project.eyebrow}</span>
      </div>
      <div className="project-title">
        {project.logo_url ? (
          <img
            className="project-public-logo"
            src={project.logo_url}
            alt=""
          />
        ) : (
          <span className="project-public-mark" aria-hidden="true">
            <Code2 size={22} />
          </span>
        )}
        <h3>{project.title}</h3>
        <ArrowUpRight size={26} aria-hidden="true" />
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
    </a>
  );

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
