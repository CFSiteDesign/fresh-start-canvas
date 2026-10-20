import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";

/** What a team member is looking at in the ambassador portal: one ambassador's view, or one uni's. */
export type ViewAs = { kind: "ambassador" | "uni"; id: string } | null;
type Ctx = { view: ViewAs; setView: (v: ViewAs) => void };
const Ctx = createContext<Ctx | null>(null);
const KEY = "mm-view-as";

function read(): ViewAs {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as ViewAs;
    return v && (v.kind === "ambassador" || v.kind === "uni") && typeof v.id === "string"
      ? v
      : null;
  } catch {
    return null;
  }
}

/** Holds who the team is viewing as. Only the team ever sets it; an ambassador's own login always sees their own. */
export function ViewAsProvider({ children }: { children: ReactNode }) {
  const [view, setViewState] = useState<ViewAs>(null);
  useEffect(() => setViewState(read()), []);
  const setView = (v: ViewAs) => {
    setViewState(v);
    try {
      if (v) sessionStorage.setItem(KEY, JSON.stringify(v));
      else sessionStorage.removeItem(KEY);
    } catch {
      // not remembered this visit
    }
  };
  return <Ctx.Provider value={{ view, setView }}>{children}</Ctx.Provider>;
}

/** Remember who to open the portal as, for a link from the desk (the portal reads this when it opens). */
export function rememberView(v: NonNullable<ViewAs>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // the portal opens on the first ambassador instead
  }
}

/** null outside the portal (and in the demo). */
export const useViewAs = () => useContext(Ctx);

type Options = {
  ambassadors: { id: string; name: string; uni: string | null }[];
  unis: { id: string; name: string }[];
};

/** The team's switcher: pick an ambassador, or a uni, and the whole portal shows what they'd see. */
export function ViewPicker() {
  const { role } = useAuth();
  const ctx = useViewAs();
  const optionsQ = useQuery({
    queryKey: ["view-as-options"],
    enabled: role === "team",
    queryFn: async (): Promise<Options> => {
      const [a, u] = await Promise.all([
        db
          .from("advisors")
          .select("id, name, status, universities!advisors_university_id_fkey(name, short_name)")
          .order("name"),
        db.from("universities").select("id, name, short_name, slug").order("name"),
      ]);
      const unis = (u.data ?? []) as {
        id: string;
        name: string;
        short_name: string | null;
        slug: string | null;
      }[];
      return {
        ambassadors: (
          (a.data ?? []) as unknown as {
            id: string;
            name: string;
            universities: { name: string; short_name: string | null } | null;
          }[]
        )
          .filter((x) => x.universities)
          .map((x) => ({
            id: x.id,
            name: x.name,
            uni: x.universities?.short_name || x.universities?.name || null,
          })),
        // The unis that are actually running something first; every uni is still there.
        unis: [...unis.filter((x) => x.slug), ...unis.filter((x) => !x.slug)].map((x) => ({
          id: x.id,
          name: x.short_name || x.name,
        })),
      };
    },
  });
  const opts = optionsQ.data;

  // First time in: open the first real ambassador, so the portal is never an empty page.
  useEffect(() => {
    if (!ctx || ctx.view || !opts?.ambassadors.length) return;
    const first = opts.ambassadors.find((a) => !/\(test\)/i.test(a.name)) ?? opts.ambassadors[0]!;
    ctx.setView({ kind: "ambassador", id: first.id });
  }, [ctx, opts]);

  if (role !== "team" || !ctx || !opts) return null;
  const value = ctx.view ? `${ctx.view.kind}:${ctx.view.id}` : "";
  return (
    <label className="flex items-center gap-1.5 text-[12px] text-secondary">
      <span className="hidden sm:inline">Viewing as</span>
      <select
        className="input h-8 w-44 text-[12.5px]"
        aria-label="View the portal as"
        value={value}
        onChange={(e) => {
          const [kind, id] = e.target.value.split(":");
          ctx.setView(kind && id ? { kind: kind as "ambassador" | "uni", id } : null);
        }}
      >
        <option value="" disabled>
          Pick who to view
        </option>
        <optgroup label="Ambassadors">
          {opts.ambassadors.map((a) => (
            <option key={a.id} value={`ambassador:${a.id}`}>
              {a.name} · {a.uni}
            </option>
          ))}
        </optgroup>
        <optgroup label="Unis">
          {opts.unis.map((u) => (
            <option key={u.id} value={`uni:${u.id}`}>
              {u.name} (whole uni)
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}
