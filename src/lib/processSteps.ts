import { ClipboardList, Code2, Compass, Flag, Layers, ListChecks, MessageSquare, Rocket, Search, Settings, ShieldCheck, Target } from "lucide-react";

export type ProcessStep = {
  id: string;
  title: string;
  text: string;
  delivery: string;
  icon: string;
  is_published: boolean;
};

export const processStepLimits = { count: 12, title: 120, text: 1600, delivery: 500 } as const;

// Resolve icons only through this local catalog; stored values never become SVG,
// URLs, markup, module names or arbitrary lookups on an object's prototype.
export const processIcons = {
  search: { label: "Diagnóstico", Icon: Search },
  clipboard: { label: "Planejamento", Icon: ClipboardList },
  code: { label: "Código", Icon: Code2 },
  check: { label: "Validação", Icon: ListChecks },
  compass: { label: "Direção", Icon: Compass },
  target: { label: "Objetivo", Icon: Target },
  layers: { label: "Etapas", Icon: Layers },
  message: { label: "Conversa", Icon: MessageSquare },
  settings: { label: "Ajustes", Icon: Settings },
  shield: { label: "Qualidade", Icon: ShieldCheck },
  rocket: { label: "Entrega", Icon: Rocket },
  flag: { label: "Conclusão", Icon: Flag },
} as const;

export const defaultProcessSteps: ProcessStep[] = [
  {
    id: "diagnostico", title: "Diagnóstico", icon: "search", is_published: true,
    text: "Entender quem usa, mapear o fluxo atual e identificar os dados e sistemas envolvidos.",
    delivery: "Problema definido e requisitos mapeados.",
  },
  {
    id: "planejamento", title: "Planejamento", icon: "clipboard", is_published: true,
    text: "Organizar prioridades, delimitar o escopo e definir como cada entrega será validada.",
    delivery: "Plano de entregas e critérios de aceite.",
  },
  {
    id: "construcao", title: "Construção", icon: "code", is_published: true,
    text: "Implementar telas, regras e integrações em partes revisáveis, com testes ao longo do desenvolvimento.",
    delivery: "Versões funcionais para revisão.",
  },
  {
    id: "validacao", title: "Validação e evolução", icon: "check", is_published: true,
    text: "Conferir os fluxos com quem usa, corrigir os pontos encontrados e priorizar os próximos ajustes.",
    delivery: "Entrega validada e melhorias priorizadas.",
  },
];

function ownValue(record: object, key: string): unknown {
  // Accessors and inherited properties are not JSON data.
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  return descriptor && "value" in descriptor ? descriptor.value : undefined;
}

export function resolveProcessSteps(value: unknown): ProcessStep[] {
  if (value === null || value === undefined) return defaultProcessSteps.map(step => ({ ...step }));
  if (!Array.isArray(value)) return [];
  const result: ProcessStep[] = [];
  const ids = new Set<string>();
  for (let index = 0; index < value.length && result.length < processStepLimits.count; index++) {
    const entry: unknown = ownValue(value, String(index));
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const id = ownValue(entry, "id");
    const title = ownValue(entry, "title");
    const text = ownValue(entry, "text");
    const delivery = ownValue(entry, "delivery");
    const icon = ownValue(entry, "icon");
    const published = ownValue(entry, "is_published");
    if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(id) || ids.has(id)
      || typeof title !== "string" || !title.trim() || title.length > processStepLimits.title
      || typeof text !== "string" || text.length > processStepLimits.text
      || typeof delivery !== "string" || delivery.length > processStepLimits.delivery
      || typeof icon !== "string" || !Object.hasOwn(processIcons, icon)
      || typeof published !== "boolean") continue;
    ids.add(id);
    result.push({ id, title, text, delivery, icon, is_published: published });
  }
  return result;
}
