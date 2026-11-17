import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { previewDb } from "@/lib/preview/db";
import { PREVIEW } from "@/lib/preview/mode";

// Untyped handle for tables added after the last type generation (profiles,
// the concierge tables, leads, new advisor columns). Swap back to `supabase`
// once Lovable regenerates src/integrations/supabase/types.ts.
// In the dev-only design preview (lib/preview/mode.ts) it's a made-up database instead; a build never has it.
export const db = (import.meta.env.DEV && PREVIEW ? previewDb : supabase) as unknown as SupabaseClient;
