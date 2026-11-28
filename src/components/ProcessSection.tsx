import { processIcons, resolveProcessSteps } from "../lib/processSteps";
import "./ProcessSection.css";

export function ProcessSection({ title, text, kicker, id = "processo", steps }: { title: string; text: string; kicker: string; id?: string; steps?: unknown }) {
  const published = resolveProcessSteps(steps).filter(step => step.is_published);
  return (
    <section id={id} className="process page-section" aria-labelledby={`${id}-heading`}>
      <div className="section-kicker process-kicker">{kicker}</div>
      <div className="process-heading">
        <h2 id={`${id}-heading`}>{title}</h2>
        <p className="process-description">{text}</p>
      </div>
      {published.length > 0 && <ol className="process-stages" aria-label="Etapas do processo" role="list">
        {published.map(({ id: stepId, title: stepTitle, icon, text: description, delivery }, index) => {
          const Icon = processIcons[icon as keyof typeof processIcons].Icon;
          return <li className="process-stage" key={stepId}>
            <div className="process-stage-top" aria-hidden="true">
              <span className="process-stage-number">{String(index + 1).padStart(2, "0")}</span>
              <Icon size={20} strokeWidth={1.7} />
            </div>
            <h3>{stepTitle}</h3>
            <p className="process-stage-description">{description}</p>
            <p className="process-stage-delivery"><span>Entrega</span>{delivery}</p>
          </li>;
        })}
      </ol>}
    </section>
  );
}
