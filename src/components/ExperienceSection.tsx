import { BriefcaseBusiness, Clock3 } from "lucide-react";
import { experienceDuration, experienceInterval, formatExperienceDate, formatExperienceDuration, utcToday } from "../lib/experienceDuration";
import "./ExperienceManager.css";

export type Experience = {
  id: string;
  company: string;
  role: string;
  description: string;
  start_date: string;
  end_date: string | null;
  is_published: boolean;
  created_at?: string;
};

function ExperienceDescription({ description }: { description: string }) {
  const text = description.trim();
  if (!text) return null;
  const characters = Array.from(text);
  if (characters.length <= 220) return <p className="experience-description">{text}</p>;
  const preview = characters.slice(0, 220).join("");
  const boundary = preview.lastIndexOf(" ");
  const summary = `${(boundary >= 150 ? preview.slice(0, boundary) : preview).trimEnd()}…`;
  return <>
    <p className="experience-description experience-description-preview">{summary}</p>
    <details className="experience-description-details">
      <summary>Ver descrição completa</summary>
      <p className="experience-description">{text}</p>
    </details>
  </>;
}

export function ExperienceSection({ experiences, totalDays, id = "experiencias" }: { experiences: Experience[]; totalDays?: number | null; id?: string }) {
  const today = utcToday();
  const published = experiences.filter(item => item.is_published === true && experienceInterval(item, today))
    .sort((a, b) => b.start_date.localeCompare(a.start_date) || a.id.localeCompare(b.id));
  const duration = totalDays != null ? formatExperienceDuration(totalDays) : experienceDuration(published, today);
  if (!published.length && duration.totalDays === 0) return null;
  return (
    <section id={id} className="page-section experience-section" aria-label="Experiência profissional">
      <div className="section-kicker">Trajetória</div>
      <div className="experience-content">
        <h2>Experiência profissional</h2>
        <div className="experience-highlight" role="note" aria-label="Tempo total de experiência">
          <Clock3 aria-hidden="true" />
          <div>
            <strong>{duration.label} de experiência</strong>
            <p>Tempo acumulado da trajetória, sem contar períodos simultâneos duas vezes.</p>
            <small>Datas inicial e final incluídas; anos e meses aproximados.</small>
          </div>
        </div>
        {published.length > 0 && <ol className="experience-timeline" aria-label="Experiências profissionais">
          {published.map(item => (
            <li key={item.id} className="experience-entry">
              <BriefcaseBusiness aria-hidden="true" />
              <div>
                <p className="experience-dates">
                  <time dateTime={item.start_date}>{formatExperienceDate(item.start_date)}</time>
                  {" — "}
                  {item.end_date === null ? <span className="experience-current">Atual</span> : <time dateTime={item.end_date}>{formatExperienceDate(item.end_date)}</time>}
                </p>
                <h3>{item.role}</h3>
                <p className="experience-company">{item.company}</p>
                <ExperienceDescription description={item.description ?? ""} />
              </div>
            </li>
          ))}
        </ol>}
      </div>
    </section>
  );
}
