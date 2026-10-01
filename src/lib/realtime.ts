import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

// Re-run the given queries whenever any of the tables change, so a search or a run of openers finishing
// in the background (or a teammate's change) shows up without a reload.
// Off until there's a session, so nothing subscribes as a signed-out visitor.
export function useLiveTables(tables: string[], queryKeys: string[][], enabled = true) {
  const queryClient = useQueryClient();
  const tablesKey = tables.join(",");
  const keysKey = JSON.stringify(queryKeys);

  useEffect(() => {
    if (!enabled) return;
    const channel = supabase.channel(`desk-${tablesKey}-${Math.random().toString(36).slice(2, 8)}`);
    for (const table of tablesKey.split(",")) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        for (const key of JSON.parse(keysKey) as string[][]) {
          queryClient.invalidateQueries({ queryKey: key });
        }
      });
    }
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [tablesKey, keysKey, queryClient, enabled]);
}
