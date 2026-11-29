import { useState } from "react";
import { ArrowUpRight, GraduationCap } from "lucide-react";
import { isEducation, safeEducationUrl, type Education } from "../lib/education";
import "./EducationSection.css";

function InstitutionEmblem({ url, institution }: { url: string; institution: string }) {
  const source = safeEducationUrl(url);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  return <div className="education-emblem">
    {source && failedSource !== source
      ? <img key={source} src={source} alt={`Brasão de ${institution}`} loading="lazy" decoding="async" onError={() => setFailedSource(source)} />
      : <GraduationCap aria-hidden="true" />}
  </div>;
}

export function EducationSection({ education, id = "formacao" }: { education: Education[]; id?: string }) {
  const published = education.filter(item => isEducation(item) && item.is_published);
  if (!published.length) return null;
  return <section id={id} className="education-section page-section" aria-labelledby={`${id}-title`}>
    <div className="education-content">
      <div className="education-heading">
        <h2 id={`${id}-title`}>Formação e certificações</h2>
        <p>Instituições, cursos e certificações que fazem parte da minha trajetória.</p>
      </div>
      <ul className="education-grid" aria-label="Formação e certificados" role="list">
        {published.map(item => {
          const certificate = safeEducationUrl(item.certificate_url);
          return <li className="education-card" key={item.id}>
            <div className="education-card-top">
              <InstitutionEmblem url={item.logo_url} institution={item.institution} />
              <span className="education-kind">{item.kind === "certification" ? "Certificação" : "Formação"}</span>
            </div>
            <h3>{item.title}</h3>
            <p className="education-institution">{item.institution}</p>
            {item.year !== null && <time className="education-year" dateTime={String(item.year)}>{item.year}</time>}
            {item.description.trim() && <p className="education-description">{item.description}</p>}
            {certificate && <a className="education-certificate" href={certificate} target="_blank" rel="noopener noreferrer"
              aria-label={`Ver certificado de ${item.title}`}>
              Ver certificado <ArrowUpRight size={17} aria-hidden="true" />
            </a>}
          </li>;
        })}
      </ul>
    </div>
  </section>;
}
