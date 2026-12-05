// The student sites' shared rules, for the browser. The same files run inside
// the giveaway edge functions, so the pages and the server can't disagree.
// (Never re-export supabase-store.ts from here: it's server only.)
export * from "../../../supabase/functions/_shared/student/dates.ts";
export * from "../../../supabase/functions/_shared/student/codes.ts";
export * from "../../../supabase/functions/_shared/student/draw.ts";
export * from "../../../supabase/functions/_shared/student/giveaway.ts";
export * from "../../../supabase/functions/_shared/student/desk.ts";
export * from "../../../supabase/functions/_shared/student/money.ts";
export * from "../../../supabase/functions/_shared/student/plans.ts";
export * from "../../../supabase/functions/_shared/student/spots.ts";
export * from "../../../supabase/functions/_shared/student/itineraries.ts";
export * from "../../../supabase/functions/_shared/student/trip.ts";
export * from "../../../supabase/functions/_shared/student/earnings.ts";
export * from "../../../supabase/functions/_shared/student/bonuses.ts";
export * from "../../../supabase/functions/_shared/student/creators.ts";
export * from "../../../supabase/functions/_shared/student/winners.ts";
