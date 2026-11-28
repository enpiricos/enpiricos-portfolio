import { useId, useState } from "react";
import { Layers, X } from "lucide-react";
import { TechnologyIcon, technologyMatchesQuery } from "./TechnologyIcon";
import { parseProjectStack, serializeProjectStack, technologyKey } from "../lib/projectTechnologies";
import "./ProjectTechnologyPicker.css";

type Knowledge = {
  id: string;
  name?: string | null;
  category?: string | null;
  icon?: string | null;
  icon_name?: string | null;
  icon_url?: string | null;
  is_published?: boolean;
};

export function ProjectTechnologyPicker({
  tools, value, onChange,
}: { tools: Knowledge[]; value: string; onChange: (value: string) => void }) {
  const helpId = useId();
  const [search, setSearch] = useState("");
  const [initialSelection] = useState(() => parseProjectStack(value));
  const selected = parseProjectStack(value);
  const selectedKeys = new Set(selected.map(technologyKey));
  const options = new Map<string, { label: string; tool?: Knowledge }>();
  for (const tool of tools) {
    const label = tool.name?.trim() || tool.icon_name?.trim() || tool.icon?.trim()
      || `Ícone personalizado (${tool.id.slice(-6)})`;
    const key = technologyKey(label);
    if (!options.has(key)) options.set(key, { label, tool });
  }
  // Keep legacy choices available until this editor closes, so deselection is undoable.
  for (const label of [...initialSelection, ...selected]) {
    if (!options.has(technologyKey(label))) options.set(technologyKey(label), { label });
  }
  const visible = [...options.entries()].filter(([, { label, tool }]) =>
    technologyMatchesQuery(label, search)
    || Boolean(tool && technologyMatchesQuery(tool.icon_name || tool.icon || label, search)),
  );
  function toggle(label: string) {
    const key = technologyKey(label);
    onChange(serializeProjectStack(selectedKeys.has(key)
      ? selected.filter((name) => technologyKey(name) !== key)
      : [...selected, label]));
  }

  return (
    <fieldset className="project-technology-picker" aria-describedby={helpId}>
      <legend className="field-heading"><Layers aria-hidden="true" />Tecnologias</legend>
      <p id={helpId} className="project-technology-help">
        Selecione uma ou mais opções dos seus Conhecimentos. Inclui itens ocultos da faixa do site.
      </p>
      {selected.length > 0 && (
        <div className="project-technology-selected" aria-label="Tecnologias selecionadas">
          {selected.map((label) => (
            <button type="button" key={technologyKey(label)} onClick={() => toggle(label)} aria-label={`Remover tecnologia ${label}`}>
              <span>{label}</span><X size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      <input type="search" aria-label="Buscar conhecimentos para o projeto"
        placeholder="Buscar nos conhecimentos cadastrados…" value={search}
        onChange={(event) => setSearch(event.target.value)} />
      <div className="project-technology-options">
        {visible.map(([key, { label, tool }]) => (
          <label className="project-technology-option" key={key}>
            <input type="checkbox" aria-label={label} checked={selectedKeys.has(key)} onChange={() => toggle(label)} />
            <TechnologyIcon name={tool?.icon_name || tool?.icon || label} url={tool?.icon_url || undefined} label={label} />
            <span className="project-technology-copy">
              <strong>{label}</strong>
              <small>{tool ? [tool.category, tool.is_published === false ? "Oculto na faixa" : ""].filter(Boolean).join(" · ") : "Salva neste projeto; não cadastrada em Conhecimentos"}</small>
            </span>
          </label>
        ))}
        {visible.length === 0 && <p className="project-technology-help">
          {options.size ? "Nenhum conhecimento encontrado nesta busca." : "Nenhum conhecimento cadastrado. Adicione opções em Conhecimentos para selecioná-las aqui."}
        </p>}
      </div>
      <span className="project-technology-help" aria-live="polite">{selected.length} selecionada(s)</span>
    </fieldset>
  );
}
