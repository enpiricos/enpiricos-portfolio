import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "../lib/supabase";
import { defaultPresentation, PRESENTATION_CHANGED, resolvePresentation, type SitePresentation as Settings } from "../lib/sitePresentation";
import { resolveSiteOrder, type SiteOrder } from "../lib/siteOrder";

/** A separate read keeps older databases from breaking the existing content. */
export function SitePresentation({ children }: { children: (settings: Settings & SiteOrder) => ReactNode }) {
  const [settings, setSettings] = useState({ ...defaultPresentation, ...resolveSiteOrder() });
  useEffect(() => {
    let live = true;
    let saved = false;
    const changed = (event: Event) => {
      saved = true;
      setSettings(previous => ({ ...previous, ...resolvePresentation((event as CustomEvent<Settings>).detail) }));
    };
    window.addEventListener(PRESENTATION_CHANGED, changed);
    if (supabase) {
      void (async () => {
        const current = await supabase.from("site_content").select("show_projects,page_title,projects_layout,sections_order,projects_order").eq("id", "main").maybeSingle();
        // A not-yet-applied ordering migration must not discard the previous
        // title/layout settings. Older databases get the existing query.
        const result = current.error?.code === "42703" || current.error?.code === "PGRST204"
          ? await supabase.from("site_content").select("show_projects,page_title,projects_layout").eq("id", "main").maybeSingle() : current;
        if (live && !saved && !result.error && result.data) setSettings({ ...resolvePresentation(result.data), ...resolveSiteOrder(result.data) });
      })().catch(() => { /* Preserve defaults when the additive migration is absent. */ });
    }
    return () => { live = false; window.removeEventListener(PRESENTATION_CHANGED, changed); };
  }, []);
  useEffect(() => { document.title = settings.page_title; }, [settings.page_title]);
  return children(settings);
}
