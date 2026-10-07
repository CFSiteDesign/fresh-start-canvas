import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Btn, Empty, Icon, Labelled, Panel, PanelHeader, Pending, SkeletonRows, toast } from "@/components/desk/kit";
import { QrCode, qrSvg } from "@/components/mm/QrCode";
import { deskApi } from "@/lib/student/api";
import { cleanSource } from "@/lib/student/shared";
import { download, useGiveawayUnis } from "./common";

/** A QR code per poster spot, so the desk can see which spots bring people in. */
export function Posters() {
  const unisQ = useGiveawayUnis();
  const live = (unisQ.data ?? []).filter((u) => u.slug);
  const [uni, setUni] = useState("");
  const [spot, setSpot] = useState("library");
  useEffect(() => {
    if (!uni && live[0]) setUni(live[0].id);
  }, [uni, live]);

  const picked = live.find((u) => u.id === uni);
  const src = cleanSource(spot);
  const url = picked ? `${window.location.origin}/win/${picked.slug}${src ? `?src=${src}` : ""}` : "";
  const sourcesQ = useQuery({ queryKey: ["gw-sources", uni], queryFn: async () => (await deskApi.sources(uni || null)).sources, enabled: !!uni });

  async function save() {
    download(`poster-${picked?.slug}-${src ?? "general"}.svg`, await qrSvg(url), "image/svg+xml");
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied.");
    } catch {
      toast.error("Couldn't copy.");
    }
  }

  if (unisQ.data && !live.length) return <Panel><Empty text="No uni has a link yet" hint="Give a uni a link name on the Unis tab first." /></Panel>;

  return (
    <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-4 items-start">
      <Panel>
        <PanelHeader title="Make a poster code" tip="Print one per spot. Everyone who scans it is tagged with the spot." />
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Labelled label="Uni">
              <select className="input" value={uni} onChange={(e) => setUni(e.target.value)}>
                {live.map((u) => <option key={u.id} value={u.id}>{u.short}{u.live ? "" : " (not live)"}</option>)}
              </select>
            </Labelled>
            <Labelled label="Spot" hint="One word: library, su, halls, gym.">
              <input className="input" value={spot} onChange={(e) => setSpot(e.target.value)} placeholder="library" />
            </Labelled>
          </div>
          {url && (
            <div className="flex items-center gap-4">
              <div className="rounded-xl sq bg-white p-2 border border-line"><QrCode value={url} size={148} label={`QR code for ${url}`} light="#ffffff" /></div>
              <div className="min-w-0 space-y-2">
                <div className="mono text-ink break-all">{url.replace(/^https?:\/\//, "")}</div>
                <div className="flex gap-2 flex-wrap">
                  <Btn size="sm" variant="primary" onClick={save}><Icon name="qr" className="w-3.5 h-3.5" />Download SVG</Btn>
                  <Btn size="sm" onClick={copy}><Icon name="copy" className="w-3.5 h-3.5" />Copy link</Btn>
                </div>
              </div>
            </div>
          )}
          <div className="text-[12.5px] text-warning">Print only once the site is on its final address: a printed code can&apos;t change.</div>
        </div>
      </Panel>
      <Panel>
        <PanelHeader title="Which spots work" tip="Entrants by the poster or story they first came from." />
        {!sourcesQ.data ? (
          <Pending query={sourcesQ}><SkeletonRows rows={4} /></Pending>
        ) : !sourcesQ.data.length ? (
          <Empty text="Nobody from here yet" />
        ) : (
          sourcesQ.data.map((s) => (
            <div key={s.source ?? "none"} className="row">
              <span className="flex-1 text-[13.5px] text-ink">{s.source ?? "No poster or story"}</span>
              <span className="text-[13px] font-semibold tabular-nums text-ink">{s.entrants}</span>
            </div>
          ))
        )}
      </Panel>
    </div>
  );
}
