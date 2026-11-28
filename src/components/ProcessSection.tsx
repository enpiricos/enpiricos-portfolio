import { ClipboardList, Code2, ListChecks, Search } from "lucide-react";
import "./ProcessSection.css";

const steps = [
  {
    title: "Diagnóstico",
    icon: Search,
    text: "Entender quem usa, mapear o fluxo atual e identificar os dados e sistemas envolvidos.",
    delivery: "Problema definido e requisitos mapeados.",
  },
  {
    title: "Planejamento",
    icon: ClipboardList,
    text: "Organizar prioridades, delimitar o escopo e definir como cada entrega será validada.",
    delivery: "Plano de entregas e critérios de aceite.",
  },
  {
    title: "Construção",
    icon: Code2,
    text: "Implementar telas, regras e integrações em partes revisáveis, com testes ao longo do desenvolvimento.",
    delivery: "Versões funcionais para revisão.",
  },
  {
    title: "Validação e evolução",
    icon: ListChecks,
    text: "Conferir os fluxos com quem usa, corrigir os pontos encontrados e priorizar os próximos ajustes.",
    delivery: "Entrega validada e melhorias priorizadas.",
  },
];

export function ProcessSection({ title, text, kicker, id = "processo" }: { title: string; text: string; kicker: string; id?: string }) {
  return (
    <section id={id} className="process page-section" aria-labelledby={`${id}-heading`}>
      <div className="section-kicker process-kicker">{kicker}</div>
      <div className="process-heading">
        <h2 id={`${id}-heading`}>{title}</h2>
        <p className="process-description">{text}</p>
      </div>
      <ol className="process-stages" aria-label="Etapas do processo" role="list">
        {steps.map(({ title: stepTitle, icon: Icon, text: description, delivery }, index) => (
          <li className="process-stage" key={stepTitle}>
            <div className="process-stage-top" aria-hidden="true">
              <span className="process-stage-number">{String(index + 1).padStart(2, "0")}</span>
              <Icon size={20} strokeWidth={1.7} />
            </div>
            <h3>{stepTitle}</h3>
            <p className="process-stage-description">{description}</p>
            <p className="process-stage-delivery"><span>Entrega</span>{delivery}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
