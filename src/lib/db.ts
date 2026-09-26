import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

// Untyped handle for tables added after the last type generation (profiles,
// the concierge tables, leads, new advisor columns). Swap back to `supabase`
// once Lovable regenerates src/integrations/supabase/types.ts.
export const db = supabase as unknown as SupabaseClient;
