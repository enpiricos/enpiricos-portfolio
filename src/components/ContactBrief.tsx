import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import {
  contactBriefAction, contactBriefLength, contactBriefLimits, contactBriefTypes, contactBriefUrgencies,
  formatContactBrief, validateContactBrief, type ContactBriefDraft, type ContactBriefErrors, type ContactBriefType,
} from "../lib/contactBrief";
import "./ContactBrief.css";

export function ContactBrief({ phone }: { phone: string }) {
  const id = useId();
  const [draft, setDraft] = useState<ContactBriefDraft>({ challengeType: "", name: "", challenge: "", urgency: "Sem data definida" });
  const [errors, setErrors] = useState<ContactBriefErrors>({});
  const radioRefs = useRef<(HTMLInputElement | null)[]>([]);
  const nameRef = useRef<HTMLInputElement>(null);
  const challengeRef = useRef<HTMLTextAreaElement>(null);
  const urgencyRef = useRef<HTMLSelectElement>(null);
  const action = contactBriefAction(phone);
  const selectedType = contactBriefTypes.find(type => type.value === draft.challengeType);

  function clearError(field: keyof ContactBriefDraft) {
    const control = field === "challengeType" ? radioRefs.current[0] : field === "name" ? nameRef.current : field === "challenge" ? challengeRef.current : urgencyRef.current;
    control?.setCustomValidity("");
    setErrors(current => ({ ...current, [field]: undefined }));
  }

  function chooseType(value: ContactBriefType) {
    setDraft(current => ({ ...current, challengeType: value }));
    clearError("challengeType");
  }

  // Visible controls have no names: native GET must include only the brief.
  // Real radios use the usual single Tab stop and arrow keys without serializing a group name.
  function moveType(event: KeyboardEvent<HTMLInputElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight": case "ArrowDown": next = (index + 1) % contactBriefTypes.length; break;
      case "ArrowLeft": case "ArrowUp": next = (index - 1 + contactBriefTypes.length) % contactBriefTypes.length; break;
      case "Home": next = 0; break;
      case "End": next = contactBriefTypes.length - 1; break;
      default: return;
    }
    event.preventDefault();
    chooseType(contactBriefTypes[next].value);
    radioRefs.current[next]?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    if (!action) { event.preventDefault(); return; }
    const nextErrors = validateContactBrief(draft);
    setErrors(nextErrors);
    const controls = { challengeType: radioRefs.current[0], name: nameRef.current, challenge: challengeRef.current, urgency: urgencyRef.current };
    for (const field of Object.keys(controls) as (keyof ContactBriefDraft)[]) controls[field]?.setCustomValidity(nextErrors[field] ?? "");
    const invalidField = (Object.keys(controls) as (keyof ContactBriefDraft)[]).find(field => nextErrors[field]);
    if (invalidField) {
      event.preventDefault();
      controls[invalidField]?.focus();
      controls[invalidField]?.reportValidity();
    } else if (!event.currentTarget.reportValidity()) event.preventDefault();
    // A valid submit uses the browser's GET navigation in a separate tab.
    // Keep the draft; opening WhatsApp is not confirmation that a message was sent.
  }

  return (
    <form className="contact-brief" aria-labelledby={`${id}-title`} aria-describedby={`${id}-review`}
      action={action ?? undefined} method="get" target="_blank" rel="noopener noreferrer" acceptCharset="UTF-8" noValidate onSubmit={submit}>
      <div className="contact-brief-heading">
        <h3 id={`${id}-title`}>Qual desafio vamos destravar?</h3>
        <p>Conte o essencial para começarmos uma conversa com contexto.</p>
      </div>
      <fieldset className="contact-brief-types" role="radiogroup" aria-labelledby={`${id}-type-label`} aria-describedby={errors.challengeType ? `${id}-type-error` : undefined}>
        <legend id={`${id}-type-label`}>Que tipo de desafio?</legend>
        <div className="contact-brief-chips">
          {contactBriefTypes.map((type, index) => (
            <label className="contact-brief-chip" key={type.value}>
              <input type="radio" value={type.value} checked={draft.challengeType === type.value}
                ref={element => { radioRefs.current[index] = element; }}
                required={index === 0 && !draft.challengeType} aria-invalid={Boolean(errors.challengeType)}
                tabIndex={draft.challengeType === type.value || (!draft.challengeType && index === 0) ? 0 : -1}
                onChange={() => chooseType(type.value)} onKeyDown={event => moveType(event, index)} />
              <span>{type.label}</span>
            </label>
          ))}
        </div>
        {errors.challengeType && <p className="contact-brief-error" id={`${id}-type-error`}>{errors.challengeType}</p>}
      </fieldset>
      <div className="contact-brief-field">
        <label htmlFor={`${id}-name`}>Seu nome</label>
        <input id={`${id}-name`} type="text" ref={nameRef} autoComplete="given-name" required
          minLength={contactBriefLimits.name.min} maxLength={contactBriefLimits.name.max * 2}
          placeholder="Como posso chamar você?" value={draft.name} aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? `${id}-name-error` : undefined}
          onChange={event => { setDraft(current => ({ ...current, name: event.target.value })); clearError("name"); }} />
        {errors.name && <p className="contact-brief-error" id={`${id}-name-error`}>{errors.name}</p>}
      </div>
      <div className="contact-brief-field">
        <label htmlFor={`${id}-challenge`}>O que precisa funcionar melhor?</label>
        <p className="contact-brief-hint" id={`${id}-hint`}>{selectedType?.hint ?? "Conte o contexto de hoje e o resultado que você espera alcançar."}</p>
        <textarea id={`${id}-challenge`} ref={challengeRef} rows={4} required
          minLength={contactBriefLimits.challenge.min} maxLength={contactBriefLimits.challenge.max * 2}
          placeholder="Hoje acontece… e eu gostaria que…" value={draft.challenge} aria-invalid={Boolean(errors.challenge)}
          aria-describedby={`${id}-hint ${id}-count${errors.challenge ? ` ${id}-challenge-error` : ""}`}
          onChange={event => { setDraft(current => ({ ...current, challenge: event.target.value })); clearError("challenge"); }} />
        <p className="contact-brief-count" id={`${id}-count`}>{contactBriefLength(draft.challenge)} / 1.000 caracteres</p>
        {errors.challenge && <p className="contact-brief-error" id={`${id}-challenge-error`}>{errors.challenge}</p>}
      </div>
      <div className="contact-brief-field">
        <label htmlFor={`${id}-urgency`}>Prazo <span className="contact-brief-optional">(opcional)</span></label>
        <select id={`${id}-urgency`} ref={urgencyRef} value={draft.urgency} aria-invalid={Boolean(errors.urgency)}
          aria-describedby={errors.urgency ? `${id}-urgency-error` : undefined}
          onChange={event => { const urgency = contactBriefUrgencies.find(value => value === event.target.value); if (urgency) setDraft(current => ({ ...current, urgency })); clearError("urgency"); }}>
          {contactBriefUrgencies.map(urgency => <option key={urgency}>{urgency}</option>)}
        </select>
        {errors.urgency && <p className="contact-brief-error" id={`${id}-urgency-error`}>{errors.urgency}</p>}
      </div>
      <input type="hidden" name="text" value={formatContactBrief(draft)} />
      <div className="contact-brief-footer">
        <button className="contact-brief-submit" type="submit" disabled={!action} aria-describedby={`${id}-review${!action ? ` ${id}-unavailable` : ""}`}>
          <FontAwesomeIcon icon={faWhatsapp} aria-hidden="true" />
          <span>Revisar no WhatsApp</span>
        </button>
        <p className="contact-brief-review" id={`${id}-review`}>Você revisa a mensagem no WhatsApp antes de enviar. Nada é enviado automaticamente.</p>
        {!action && <p className="contact-brief-unavailable" id={`${id}-unavailable`}>O WhatsApp está indisponível no momento. Para conversar, use as redes no rodapé.</p>}
      </div>
    </form>
  );
}
