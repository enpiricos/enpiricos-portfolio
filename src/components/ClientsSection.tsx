import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Pause, Play } from "lucide-react";
import "./ClientManager.css";

export type Client = {
  id: string;
  name: string;
  description: string;
  website: string;
  allow_click?: boolean;
  logo_url: string;
  is_published: boolean;
  sort_order: number;
  created_at: string;
};

/** Only absolute HTTP(S) addresses are navigable, including for legacy records. */
export function safeClientWebsite(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (!/^https?:\/\//i.test(trimmed)) return "";
  try {
    const url = new URL(trimmed);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname
      ? url.href
      : "";
  } catch {
    return "";
  }
}

export function ClientsSection({ clients, id = "clientes" }: { clients: Client[]; id?: string }) {
  const visible = useMemo(() => clients.filter(client => client.is_published), [clients]);
  const viewport = useRef<HTMLDivElement>(null);
  const original = useRef<HTMLUListElement>(null);
  const [paused, setPaused] = useState(false);
  const [loop, setLoop] = useState({ repetitions: 1, width: 0 });

  useEffect(() => {
    const frame = viewport.current;
    const list = original.current;
    if (!frame || !list) return;
    // Each list includes its trailing space, so both cycles have identical seams.
    // A complete cycle must cover the viewport even with only one client.
    const measure = () => {
      if (list.matches(":focus-within") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const width = list.getBoundingClientRect().width;
      if (!width) return;
      const repetitions = Math.max(1, Math.ceil(frame.clientWidth / width));
      setLoop(current => current.repetitions === repetitions && current.width === width
        ? current : { repetitions, width });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(list);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    motion.addEventListener("change", measure);
    return () => { observer.disconnect(); motion.removeEventListener("change", measure); };
  }, [visible]);

  if (!visible.length) return null;
  const distance = loop.width * loop.repetitions;
  const motionLabel = paused ? "Mover clientes" : "Pausar animação dos clientes";
  const style = {
    "--clients-cycle-width": `${distance}px`,
    "--clients-duration": `${Math.max(16, distance / 36)}s`,
  } as CSSProperties;

  function items(duplicate: boolean) {
    return visible.map(client => {
      const website = client.allow_click === true ? safeClientWebsite(client.website) : "";
      const logo = client.logo_url
        ? <img className="client-public-logo" src={client.logo_url} alt={duplicate ? "" : `Logo de ${client.name}`} loading="eager" />
        : <span className="client-name-fallback">{client.name}</span>;
      return (
        <li className="client-card" key={client.id} data-client-id={client.id}>
          {website ? <a className="client-logo-surface" href={website} target="_blank" rel="noopener noreferrer"
            aria-label={`Visitar site de ${client.name}`} tabIndex={duplicate ? -1 : undefined}
            // Keep native navigation (including modifier clicks) without a second
            // focus sequence. Only the original list participates in keyboard use.
            onMouseDown={duplicate ? event => { if (event.button === 0) event.preventDefault(); } : undefined}>
            {logo}
          </a> : <div className="client-logo-surface">{logo}</div>}
          {!duplicate && <div className="client-caption"><h3>{client.name}</h3>
            {client.description?.trim() && <p>{client.description}</p>}
          </div>}
        </li>
      );
    });
  }

  return (
    <section id={id} className="clients-section page-section" aria-labelledby={`${id}-title`}>
      <div className="section-kicker">/ clientes</div>
      <div className="clients-content">
        <h2 id={`${id}-title`}>Clientes que confiaram em nossas soluções</h2>
        <div className="clients-carousel" data-paused={paused}>
          <div className="clients-carousel-toolbar">
            <button className="clients-motion-control" type="button" aria-pressed={paused}
              aria-label={motionLabel} title={motionLabel} aria-controls={`${id}-track`} onClick={event => {
                setPaused(value => !value);
                // Touch has no pointer departure to release focus-within.
                if (event.detail > 0 && !matchMedia("(hover: hover)").matches) event.currentTarget.blur();
              }}>
              {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
            </button>
          </div>
          <div className="clients-carousel-viewport" ref={viewport}>
            <div id={`${id}-track`} className="clients-track" style={style} data-ready={distance > 0}>
              <div className="clients-cycle">
                <ul className="clients-grid clients-original" ref={original} aria-label="Clientes" role="list">{items(false)}</ul>
                {Array.from({ length: loop.repetitions - 1 }, (_, index) =>
                  <ul className="clients-grid clients-duplicate" aria-hidden="true" key={index}>{items(true)}</ul>)}
              </div>
              <div className="clients-cycle clients-duplicate" aria-hidden="true">
                {Array.from({ length: loop.repetitions }, (_, index) =>
                  <ul className="clients-grid" key={index}>{items(true)}</ul>)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
