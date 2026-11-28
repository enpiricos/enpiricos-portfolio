import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "../lib/supabase";
import { defaultPresentation, PRESENTATION_CHANGED, resolvePresentation, type SitePresentation as Settings } from "../lib/sitePresentation";

/** A separate read keeps older databases from breaking the existing content. */
export function SitePresentation({ children }: { children: (settings: Settings) => ReactNode }) {
  const [settings, setSettings] = useState(defaultPresentation);
  useEffect(() => {
    let live = true;
    let saved = false;
    const changed = (event: Event) => {
      saved = true;
      setSettings(resolvePresentation((event as CustomEvent<Settings>).detail));
    };
    window.addEventListener(PRESENTATION_CHANGED, changed);
    if (supabase) {
      void Promise.resolve(supabase.from("site_content").select("show_projects,page_title,projects_layout")
        .eq("id", "main").maybeSingle()).then(({ data, error }) => {
          if (live && !saved && !error && data) setSettings(resolvePresentation(data));
        }).catch(() => { /* Preserve defaults when the additive migration is absent. */ });
    }
    return () => { live = false; window.removeEventListener(PRESENTATION_CHANGED, changed); };
  }, []);
  useEffect(() => { document.title = settings.page_title; }, [settings.page_title]);
  return children(settings);
}
