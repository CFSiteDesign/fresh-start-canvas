import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, Field, PageHeader, Panel, Pill, selectClass } from "@/components/desk/ui";
import { shortDate, type Advisor, type University } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/advisors")({
  component: Advisors,
});

type Row = Advisor & { universities: Pick<University, "name" | "short_name"> | null };

const EMPTY = { name: "", email: "", ig_username: "", university_id: "", creator_code: "" };

function Advisors() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);

  useLiveTables(["advisors"], [["advisors"]]);

  const { data: rows, isLoading } = useQuery({
    queryKey: ["advisors"],
    queryFn: async () => {
      const { data, error } = await supabase.from("advisors").select("*, universities(name, short_name)").order("created_at", { ascending: false });
      if (error) throw error;
      return data as Row[];
    },
  });

  const { data: unis } = useQuery({
    queryKey: ["universities"],
    queryFn: async () => {
      const { data, error } = await supabase.from("universities").select("*").order("name");
      if (error) throw error;
      return data as University[];
    },
  });

  const add = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault();
      const ig = form.ig_username.trim().replace(/^@/, "").toLowerCase() || null;
      const { data: prospect } = ig ? await supabase.from("prospects").select("id").eq("ig_username", ig).maybeSingle() : { data: null };
      const { error } = await supabase.from("advisors").insert({
        name: form.name.trim(),
        email: form.email.trim() || null,
        ig_username: ig,
        university_id: form.university_id || null,
        creator_code: form.creator_code.trim() || null,
        prospect_id: prospect?.id ?? null,
        status: form.creator_code.trim() ? "active" : "onboarding",
        onboarded_at: form.creator_code.trim() ? new Date().toISOString() : null,
      });
      if (error) throw error;
      if (prospect?.id) await supabase.from("prospects").update({ stage: form.creator_code.trim() ? "active" : "onboarded" }).eq("id", prospect.id);
    },
    onSuccess: () => {
      setForm(EMPTY);
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["advisors"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("advisors").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["advisors"] }),
  });

  return (
    <>
      <PageHeader
        title="Advisors"
        blurb="Students who said yes and are through onboarding. Codes and commission live in Creator Hub."
        actions={
          <Button onClick={() => setOpen(!open)} variant={open ? "outline" : "default"}>
            {open ? "Close" : "Add an advisor"}
          </Button>
        }
      />
      {open && (
        <Panel title="New advisor" className="mb-6">
          <form onSubmit={(e) => add.mutate(e)} className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Email">
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Instagram handle" hint="If they came through the desk, this links the two records.">
              <Input value={form.ig_username} onChange={(e) => setForm({ ...form, ig_username: e.target.value })} placeholder="@handle" />
            </Field>
            <Field label="University">
              <select className={selectClass} value={form.university_id} onChange={(e) => setForm({ ...form, university_id: e.target.value })}>
                <option value="">Pick one</option>
                {unis?.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Creator Hub code" hint="Leave blank while onboarding.">
              <Input value={form.creator_code} onChange={(e) => setForm({ ...form, creator_code: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={add.isPending}>
                Save
              </Button>
            </div>
          </form>
        </Panel>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading</p>
      ) : !rows?.length ? (
        <Empty title="No advisors yet" blurb="When a student applies and is approved, add them here." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-2 font-medium">Advisor</th>
                <th className="px-4 py-2 font-medium">University</th>
                <th className="px-4 py-2 font-medium">Code</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Since</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{[r.ig_username && `@${r.ig_username}`, r.email].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{r.universities?.short_name || r.universities?.name || ""}</td>
                  <td className="px-4 py-3 font-mono text-xs">{r.creator_code ?? ""}</td>
                  <td className="px-4 py-3">
                    <Pill tone={r.status === "active" ? "ok" : r.status === "onboarding" ? "accent" : "neutral"}>{r.status}</Pill>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{shortDate(r.onboarded_at ?? r.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <select className="h-8 rounded-md border border-input bg-background px-2 text-xs" value={r.status} onChange={(e) => setStatus.mutate({ id: r.id, status: e.target.value })}>
                      {["onboarding", "active", "paused", "ended"].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
