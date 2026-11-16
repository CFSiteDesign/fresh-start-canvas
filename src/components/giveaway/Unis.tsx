import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Btn, Empty, Panel, Pending, SkeletonRows, Tag, Toggle, toast } from "@/components/desk/kit";
import { deskApi } from "@/lib/student/api";
import type { DeskUni } from "@/lib/student/shared";
import { useGiveawayUnis } from "./common";

/** Each uni's link name (/win/exeter) and whether its giveaway is open. Unis come from the Universities page. */
export function Unis() {
  const unisQ = useGiveawayUnis();
  if (!unisQ.data) return <Panel><Pending query={unisQ}><SkeletonRows rows={4} /></Pending></Panel>;
  if (!unisQ.data.length) return <Panel><Empty text="No universities yet" hint="Add them on the Universities page, then give each one a link name here." /></Panel>;
  return <Panel>{unisQ.data.map((u) => <UniRow key={u.id} u={u} />)}</Panel>;
}

function UniRow({ u }: { u: DeskUni }) {
  const queryClient = useQueryClient();
  const [slug, setSlug] = useState(u.slug ?? "");
  const save = useMutation({
    mutationFn: (patch: { slug?: string; live?: boolean }) => deskApi.updateUni(u.id, patch),
    onSuccess: (_, patch) => {
      toast.success(patch.live === undefined ? "Link name saved." : patch.live ? `${u.short}'s giveaway is open.` : `${u.short}'s giveaway is closed.`);
      void queryClient.invalidateQueries({ queryKey: ["gw-unis"] });
    },
    onError: (e) => {
      toast.error(e.message);
      setSlug(u.slug ?? "");
    },
  });
  const dirty = slug.trim().toLowerCase() !== (u.slug ?? "");

  return (
    <div className="row flex-wrap py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium text-ink truncate">{u.name}</div>
        <div className="text-[12px] text-muted tabular-nums">{u.entrants} entered · {u.thisWeek} this week · {u.toMessage} to message</div>
      </div>
      <form onSubmit={(e) => (e.preventDefault(), dirty && save.mutate({ slug }))} className="flex items-center gap-2">
        <span className="text-[12.5px] text-muted">/win/</span>
        <input className="input w-36" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="exeter" aria-label={`Link name for ${u.name}`} />
        {dirty && <Btn size="sm" type="submit" disabled={save.isPending}>Save</Btn>}
      </form>
      {u.doubleUntil && <Tag tone="gold">Double week to {u.doubleUntil.split(" ").slice(0, 2).join(" ")}</Tag>}
      <Tag tone={u.live ? "success" : "neutral"}>{u.live ? "Open" : "Closed"}</Tag>
      <Toggle checked={u.live} disabled={save.isPending} onChange={(live) => save.mutate({ live })} label={`${u.name} giveaway open`} />
    </div>
  );
}
