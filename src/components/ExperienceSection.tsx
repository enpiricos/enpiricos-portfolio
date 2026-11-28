import { BriefcaseBusiness, Clock3 } from "lucide-react";
import { experienceDuration, experienceInterval, formatExperienceDate, utcToday } from "../lib/experienceDuration";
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

export function ExperienceSection({ experiences, id = "experiencias" }: { experiences: Experience[]; id?: string }) {
  const today = utcToday();
  const published = experiences.filter(item => item.is_published === true && experienceInterval(item, today))
    .sort((a, b) => b.start_date.localeCompare(a.start_date) || a.id.localeCompare(b.id));
  if (!published.length) return null;
  const duration = experienceDuration(published, today);
  return (
    <section id={id} className="page-section experience-section" aria-label="Experiência profissional">
      <div className="section-kicker">Trajetória</div>
      <div className="experience-content">
        <h2>Experiência profissional</h2>
        <div className="experience-highlight" role="note" aria-label="Tempo total de experiência">
          <Clock3 aria-hidden="true" />
          <div>
            <strong>{duration.label} de experiência</strong>
            <p>Tempo acumulado dos períodos publicados, sem sobreposição.</p>
            <small>Datas inicial e final incluídas; anos e meses aproximados.</small>
          </div>
        </div>
        <ol className="experience-timeline" aria-label="Experiências profissionais">
          {published.map(item => (
            <li key={item.id} className="experience-entry">
              <BriefcaseBusiness aria-hidden="true" />
              <div>
                <h3>{item.role}</h3>
                <p className="experience-company">{item.company}</p>
                <p className="experience-dates">
                  <time dateTime={item.start_date}>{formatExperienceDate(item.start_date)}</time>
                  {" — "}
                  {item.end_date === null ? <span className="experience-current">Atual</span> : <time dateTime={item.end_date}>{formatExperienceDate(item.end_date)}</time>}
                </p>
                {item.description?.trim() && <p className="experience-description">{item.description}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
