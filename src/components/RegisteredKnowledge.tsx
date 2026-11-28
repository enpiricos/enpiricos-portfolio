import { useId, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { TechnologyIcon, technologyMatchesQuery } from "./TechnologyIcon";
import "./RegisteredKnowledge.css";

export type RegisteredKnowledgeItem = {
  id: string;
  name?: string | null;
  category?: string | null;
  icon?: string | null;
  icon_name?: string | null;
  icon_url?: string | null;
  is_published?: boolean;
};

export function RegisteredKnowledge({ tools }: { tools: readonly RegisteredKnowledgeItem[] }) {
  const headingId = useId();
  const searchId = useId();
  const [search, setSearch] = useState("");
  const visible = useMemo(() => tools.filter(tool =>
    [tool.name, tool.icon_name, tool.icon, tool.category].some(value =>
      value && technologyMatchesQuery(value, search)) || !search.trim(),
  ), [tools, search]);

  return <section className="registered-knowledge" aria-labelledby={headingId}>
    <h3 id={headingId}>Conhecimentos já cadastrados</h3>
    <p>Confira antes de criar outro cadastro. Inclui os conhecimentos ocultos da faixa do site.</p>
    {tools.length > 0 && <>
      <label htmlFor={searchId}><Search size={18} aria-hidden="true" />Buscar conhecimentos cadastrados</label>
      <input id={searchId} type="search" placeholder="Buscar por nome, ícone ou categoria…"
        value={search} onChange={event => setSearch(event.target.value)} />
      <p className="registered-knowledge-count" role="status">{visible.length} de {tools.length} conhecimento(s)</p>
      <ul className="registered-knowledge-list">
        {visible.map(tool => {
          const label = tool.name?.trim() || tool.icon_name?.trim() || tool.icon?.trim()
            || `Ícone personalizado (${tool.id.slice(-6)})`;
          return <li key={tool.id}>
            <TechnologyIcon name={tool.icon_name?.trim() || tool.icon?.trim() || tool.name?.trim() || undefined}
              url={tool.icon_url || undefined} label={label} />
            <span className="registered-knowledge-copy"><strong>{label}</strong>
              <small>{[tool.category, tool.is_published === false ? "Oculto na faixa" : "Exibido na faixa"].filter(Boolean).join(" · ")}</small>
            </span>
          </li>;
        })}
      </ul>
      {visible.length === 0 && <p>Nenhum conhecimento encontrado nesta busca.</p>}
    </>}
    {tools.length === 0 && <p>Nenhum conhecimento cadastrado ainda.</p>}
  </section>;
}
