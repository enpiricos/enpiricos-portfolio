import { ArrowUpRight } from "lucide-react";
import "./ClientManager.css";

export type Client = {
  id: string;
  name: string;
  description: string;
  website: string;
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
  const visible = clients.filter(client => client.is_published);
  if (!visible.length) return null;
  return (
    <section id={id} className="clients-section page-section" aria-labelledby={`${id}-title`}>
      <div className="section-kicker">/ clientes</div>
      <div className="clients-content">
        <h2 id={`${id}-title`}>Clientes que confiaram em nossas soluções</h2>
        <ul className="clients-grid" aria-label="Clientes" role="list">
          {visible.map(client => {
            const website = safeClientWebsite(client.website);
            return (
              <li className="client-card" key={client.id}>
                {client.logo_url && <img className="client-public-logo" src={client.logo_url} alt={`Logo de ${client.name}`} loading="lazy" />}
                <h3>{client.name}</h3>
                {client.description?.trim() && <p>{client.description}</p>}
                {website && <a href={website} target="_blank" rel="noopener noreferrer" aria-label={`Visitar site de ${client.name}`}>Visitar site <ArrowUpRight size={18} aria-hidden="true" /></a>}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
