import { useId } from "react";
import { ProjectCollection, type ProjectCollectionProps } from "./ProjectCollection";
import { projectGroups, reorderProjectGroup, resolveProjectGroup } from "../lib/projectGroups";
import "./ProjectGroups.css";

export function ProjectGroups(props: ProjectCollectionProps) {
  const id = useId();
  if (!props.projects.length) return <ProjectCollection {...props} />;
  let number = 0;
  return <div className="project-groups">
    {projectGroups.map(group => {
      const projects = props.projects.filter(project => resolveProjectGroup(project.project_group) === group.value)
        .map(project => ({ ...project, number: String(++number).padStart(2, "0") }));
      if (!projects.length) return null;
      const titleId = `${id}-${group.value}`;
      return <section className="project-group" key={group.value} aria-labelledby={titleId}>
        <div className="project-group-heading">
          <h2 id={titleId}>{group.label}</h2>
          <span>{projects.length} {projects.length === 1 ? "projeto" : "projetos"}</span>
        </div>
        <ProjectCollection {...props} projects={projects}
          onReorder={props.onReorder ? next => props.onReorder!(reorderProjectGroup(props.projects, group.value, next)) : undefined} />
      </section>;
    })}
  </div>;
}
