import { createClient } from "@supabase/supabase-js";
import { useEffect, useRef } from "react";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: { persistSession: false, detectSessionInUrl: false },
      })
    : null;

export function useSupportUpdates(enabled: boolean, refresh: () => void) {
  const latest = useRef(refresh);
  latest.current = refresh;
  useEffect(() => {
    if (!enabled) return;
    const update = () => latest.current();
    const client = supabase;
    const timer = setInterval(update, client ? 30000 : 4000);
    const channel = client
      ?.channel("support-updates")
      .on("broadcast", { event: "changed" }, update)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") update();
      });
    return () => {
      clearInterval(timer);
      if (channel && client) void client.removeChannel(channel);
    };
  }, [enabled]);
}
