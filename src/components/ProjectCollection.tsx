import { ArrowUpRight, Code2 } from "lucide-react";
import { formatProjectStack } from "../lib/projectTechnologies";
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

type ProjectCollectionProps = {
  projects: PublicProject[];
  layout: "list" | "grid";
};

export function ProjectCollection({ projects, layout }: ProjectCollectionProps) {
  return (
    <ul
      className={`project-list project-layout-${layout}`}
      data-layout={layout}
      aria-label="Projetos"
      role="list"
    >
      {projects.map((project) => (
        <li className="project-collection-item" key={project.number}>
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
            <span className="project-stack">
              {formatProjectStack(project.stack)}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
