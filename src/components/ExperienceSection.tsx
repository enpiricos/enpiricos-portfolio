import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { BriefcaseBusiness, Clock3 } from "lucide-react";
import { experienceDuration, experienceInterval, formatExperienceDate, formatExperienceDuration, utcToday } from "../lib/experienceDuration";
import "./ExperienceManager.css";
import { resolveExperienceMilestones, type ExperienceMilestone } from "../lib/experienceMilestones";
import "./ExperienceMilestones.css";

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

function ExperienceMilestones({ periods }: { periods: ExperienceMilestone[] }) {
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const keys = periods.map(period => JSON.stringify([period.start_year, period.end_year, period.is_current, period.summary]));
  const labels = periods.map(period => `${period.start_year}${period.is_current ? " — Atual" : period.end_year !== period.start_year ? ` — ${period.end_year}` : ""}`);
  const selectedIndex = Math.max(0, keys.indexOf(selectedKey ?? ""));
  const selected = periods[selectedIndex];
  if (!selected) return null;

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % periods.length; break;
      case "ArrowLeft": next = (index + periods.length - 1) % periods.length; break;
      case "Home": next = 0; break;
      case "End": next = periods.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setSelectedKey(keys[next]);
    tabs.current[next]?.focus();
  }

  return <div className="experience-milestones-wrap" role="group" aria-label="Períodos da trajetória profissional">
    <div className="experience-milestones" role="tablist" aria-label="Períodos de experiência" aria-orientation="horizontal"
      style={{ "--milestone-count": periods.length } as CSSProperties}>
      {labels.map((label, index) => {
        return <button className="experience-milestone" key={keys[index]} type="button" role="tab"
          id={`${id}-period-${index}`} aria-label={`Marco ${index + 1} de ${periods.length}: ${label}`}
          aria-selected={index === selectedIndex} aria-controls={`${id}-detail`} tabIndex={index === selectedIndex ? 0 : -1}
          ref={element => { tabs.current[index] = element; }}
          onClick={() => setSelectedKey(keys[index])} onKeyDown={event => navigate(event, index)}>
          <span className="experience-milestone-dot" aria-hidden="true" />
          <span className="experience-milestone-number" aria-hidden="true">{index + 1}</span>
          <span className="experience-milestone-label" aria-hidden="true">
            <span>{periods[index].start_year}</span>
            {periods[index].is_current ? <span>Atual</span>
              : periods[index].end_year !== periods[index].start_year ? <span>{periods[index].end_year}</span> : null}
          </span>
        </button>;
      })}
    </div>
    <div className="experience-milestone-picker">
      <label htmlFor={`${id}-select`}>Selecionar período</label>
      <select id={`${id}-select`} value={selectedIndex} aria-controls={`${id}-detail`}
        onChange={event => setSelectedKey(keys[Number(event.target.value)])}>
        {labels.map((label, index) => <option key={keys[index]} value={index}>Marco {index + 1} de {periods.length}: {label}</option>)}
      </select>
    </div>
    <div className="experience-milestone-detail" id={`${id}-detail`} role="tabpanel"
      aria-labelledby={`${id}-period-${selectedIndex}`} tabIndex={0}>
      <p className="experience-milestone-position">Marco {selectedIndex + 1} de {periods.length}</p>
      <p className="experience-milestone-period">
        <time dateTime={String(selected.start_year).padStart(4, "0")}>{selected.start_year}</time>
        {selected.is_current ? <> — <span className="experience-current">Atual</span></> : selected.end_year !== selected.start_year
          ? <> — <time dateTime={String(selected.end_year).padStart(4, "0")}>{selected.end_year}</time></> : null}
      </p>
      {selected.summary && <p className="experience-milestone-summary">{selected.summary}</p>}
    </div>
  </div>;
}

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

export function ExperienceSection({ experiences, totalDays, milestones, id = "experiencias" }: { experiences: Experience[]; totalDays?: number | null; milestones?: unknown; id?: string }) {
  const today = utcToday();
  const published = experiences.filter(item => item.is_published === true && experienceInterval(item, today))
    .sort((a, b) => b.start_date.localeCompare(a.start_date) || a.id.localeCompare(b.id));
  const periods = experiences.some(item => item.is_published === true) ? [] : resolveExperienceMilestones(milestones);
  const hasTotal = typeof totalDays === "number" && Number.isSafeInteger(totalDays) && totalDays >= 0;
  const duration = hasTotal ? formatExperienceDuration(totalDays) : experienceDuration(published, today);
  if (!published.length && !periods.length && duration.totalDays === 0) return null;
  return (
    <section id={id} className="page-section experience-section" aria-label="Experiência profissional">
      <div className="section-kicker">Trajetória</div>
      <div className="experience-content">
        <h2>Experiência profissional</h2>
        {duration.totalDays > 0 && <div className="experience-highlight" role="note" aria-label="Tempo total de experiência">
          <Clock3 aria-hidden="true" />
          <div>
            <strong>{duration.label} de experiência</strong>
            <p>Tempo acumulado da trajetória, sem contar períodos simultâneos duas vezes.</p>
            <small>Datas inicial e final incluídas; anos e meses aproximados.</small>
          </div>
        </div>}
        {periods.length > 0 && <ExperienceMilestones periods={periods} />}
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
