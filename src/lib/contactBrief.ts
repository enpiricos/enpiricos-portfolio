export const contactBriefTypes = [
  { value: "integration", label: "Integrar sistemas", hint: "Quais sistemas precisam conversar? Conte o que hoje é manual e o que deveria acontecer entre eles." },
  { value: "automation", label: "Automatizar uma rotina", hint: "Qual tarefa se repete? Conte como ela funciona hoje e o que você gostaria de deixar de fazer manualmente." },
  { value: "product", label: "Criar ou evoluir produto", hint: "Quem vai usar o produto? Conte o que precisa existir ou melhorar e qual resultado você espera." },
  { value: "other", label: "Outro desafio", hint: "Conte o que está travando hoje, quem é afetado e o que precisa mudar para funcionar melhor." },
] as const;

export const contactBriefUrgencies = ["Sem data definida", "Próximas semanas", "Assim que possível"] as const;
export const contactBriefLimits = { name: { min: 2, max: 60 }, challenge: { min: 20, max: 1000 } } as const;
export type ContactBriefType = typeof contactBriefTypes[number]["value"];
export type ContactBriefUrgency = typeof contactBriefUrgencies[number];
export type ContactBriefDraft = { challengeType: ContactBriefType | ""; name: string; challenge: string; urgency: ContactBriefUrgency };
export type ContactBriefErrors = Partial<Record<keyof ContactBriefDraft, string>>;

/** Accept formatted numbers, never turn arbitrary text or a URL into a phone. */
export function normalizeContactPhone(phone: unknown): string | null {
  if (typeof phone !== "string") return null;
  const input = phone.trim();
  if (!input || input.length > 64 || !/^\+?[0-9(). \u00a0\u202f-]+$/u.test(input)) return null;
  const compact = input.replace(/[ \u00a0\u202f]/gu, "");
  if (!/^\+?[0-9(][0-9().-]*[0-9)]$/u.test(compact)) return null;
  const ungrouped = compact.replace(/\([0-9]{1,4}\)/gu, "");
  if (/[()]/u.test(ungrouped) || /[.-]{2}|[.-]$/u.test(ungrouped)) return null;
  const digits = compact.replace(/[^0-9]/gu, "");
  if (input.startsWith("+")) return /^[1-9][0-9]{7,14}$/u.test(digits) ? digits : null;
  if (/^[1-9]{2}[0-9]{8,9}$/u.test(digits)) return `55${digits}`;
  return /^55[1-9]{2}[0-9]{8,9}$/u.test(digits) ? digits : null;
}

export function contactBriefLength(value: string): number {
  return Array.from(value.trim()).length;
}

export function validateContactBrief(draft: ContactBriefDraft): ContactBriefErrors {
  const errors: ContactBriefErrors = {};
  if (!contactBriefTypes.some(type => type.value === draft.challengeType)) errors.challengeType = "Escolha o tipo de desafio para orientar a conversa.";
  const nameLength = contactBriefLength(draft.name);
  if (nameLength < contactBriefLimits.name.min || nameLength > contactBriefLimits.name.max || !/[\p{L}\p{N}]/u.test(draft.name)) {
    errors.name = "Como posso chamar você? Use de 2 a 60 caracteres.";
  }
  const challengeLength = contactBriefLength(draft.challenge);
  if (challengeLength < contactBriefLimits.challenge.min || !/[\p{L}\p{N}]/u.test(draft.challenge)) {
    errors.challenge = "Conte um pouco do contexto e do resultado esperado, com pelo menos 20 caracteres.";
  } else if (challengeLength > contactBriefLimits.challenge.max) {
    errors.challenge = "Resuma o desafio em até 1.000 caracteres. Os detalhes podem ficar para a conversa.";
  }
  if (!contactBriefUrgencies.includes(draft.urgency)) errors.urgency = "Escolha uma das opções de prazo.";
  return errors;
}

export function formatContactBrief(draft: ContactBriefDraft): string {
  const type = contactBriefTypes.find(option => option.value === draft.challengeType);
  return [
    "Olá! Gostaria de conversar sobre um desafio.",
    `Nome: ${draft.name.trim()}`,
    `Desafio: ${type?.label ?? ""}`,
    `O que precisa funcionar melhor:\n${draft.challenge.trim()}`,
    `Prazo: ${draft.urgency}`,
  ].join("\n\n");
}

export function contactBriefAction(phone: unknown): string | null {
  const digits = normalizeContactPhone(phone);
  return digits ? `https://wa.me/${digits}` : null;
}

export function buildContactBriefUrl(phone: unknown, draft: ContactBriefDraft): string | null {
  const action = contactBriefAction(phone);
  if (!action || Object.keys(validateContactBrief(draft)).length > 0) return null;
  return `${action}?${new URLSearchParams({ text: formatContactBrief(draft) })}`;
}
