import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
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
  // Group admission years only for display; keep the normalized periods intact.
  const years = Array.from(new Set(periods.map(period => period.start_year))).sort((a, b) => a - b);
  const rail = useRef<HTMLOListElement>(null);
  const [lanes, setLanes] = useState(1);

  useLayoutEffect(() => {
    const element = rail.current;
    if (!element) return;
    function measure() {
      const style = getComputedStyle(element!);
      const width = element!.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      // Include the larger, bold latest year and the padding of every label.
      const labelSpace = Math.max(...Array.from(element!.querySelectorAll("time"), label => label.getBoundingClientRect().width)) + 4;
      const next = Math.max(1, Math.min(years.length, Math.ceil(labelSpace * years.length / Math.max(1, width))));
      setLanes(previous => previous === next ? previous : next);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.querySelectorAll("time").forEach(label => observer.observe(label));
    return () => observer.disconnect();
  }, [years.length]);

  const above = lanes === 1 ? 0 : Math.ceil(lanes / 2);
  const below = lanes === 1 ? 1 : Math.floor(lanes / 2);
  return <div className="experience-milestones-wrap">
    <ol ref={rail} className="experience-milestones" role="list" aria-label="Anos de admissão"
      style={{ "--milestone-count": years.length, "--rail-top": `${above * 28 + 12}px`, "--rail-height": `${(above + below) * 28 + 24}px` } as CSSProperties}>
      {years.map((year, index) => {
        const lane = index % lanes;
        const depth = lanes === 1 ? 1 : Math.floor(lane / 2) + 1;
        const direction = lanes === 1 || lane % 2 === 1 ? 1 : -1;
        const offset = direction * depth * 28;
        const current = index === years.length - 1;
        return <li className={`experience-milestone${current ? " experience-milestone-current" : ""}`} key={year}
          aria-current={current ? "step" : undefined}
          style={{ "--label-offset": `${offset}px`, "--stem-offset": `${Math.min(0, offset)}px`, "--stem-height": `${Math.abs(offset)}px` } as CSSProperties}>
          <time dateTime={String(year).padStart(4, "0")}>{year}</time>
        </li>;
      })}
    </ol>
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
