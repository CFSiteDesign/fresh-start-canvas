import { useQuery } from "@tanstack/react-query";
import { Copy, Download, Instagram, Mail } from "lucide-react";
import { useEffect, useState } from "react";

import { toast } from "@/components/desk/kit";
import { copyText } from "@/components/portal/amb";
import { useAmbassadorFirstName } from "@/components/portal/data";
import { uniShort, useMyUni } from "@/components/portal/useMyUni";
import { callConcierge } from "@/lib/concierge";
import { saveFiles } from "@/lib/save-files";
import { slapImage, type SlapSpec } from "@/lib/slap";
import {
  CLAIM,
  REPLY_HOURS,
  creatorFor,
  winnerAnnouncement,
  winnerDm,
  type UniWinner,
} from "@/lib/student/shared";

// Last month's giveaway winners on this ambassador's page, at the top of Today (Ewan, 5 Dec 2026): who won, the DM to
// send them, how they claim (Kyle Kenny: email CS@madmonkeyhostels.com, mention STUDENT AMBASSADOR WIN), and the
// story to post once they've said their first name can be shared. The names come from the Concierge function
// (winners.ts winnersFor), which only ever gives a first name and an Instagram handle.

type Mine = { uni: { name: string; slug: string | null } | null; winners: UniWinner[] };

const DEMO: Mine = {
  uni: null,
  winners: [
    {
      drawId: "demo",
      kind: "monthly",
      period: "2026-11",
      month: "November",
      shared: false,
      first: "Priya",
      instagram: "priya.travels",
      prize: "7 free nights at Mad Monkey, for you and a mate",
      status: "drawn",
      drawnAt: "2026-12-02T15:12:00Z",
      takeBy: "2 December 2027",
    },
  ],
};

function useMyWinners(demo?: boolean) {
  const { uni, advisorId } = useMyUni(demo);
  return useQuery({
    queryKey: ["my-winners", demo ? "demo" : (advisorId ?? uni?.id)],
    enabled: !!demo || !!uni,
    staleTime: 300_000,
    retry: false,
    queryFn: async (): Promise<Mine> =>
      demo
        ? DEMO
        : callConcierge<Mine>({
            action: "winners",
            mode: "ambassador",
            test_university: uni?.name ?? null,
          }),
  });
}

/** The story, drawn on the phone (the calm look), as a picture and a file to save. */
function useWinnerStory(spec: SlapSpec | null, id: string) {
  const [img, setImg] = useState<{ url: string; file: File } | null>(null);
  const key = JSON.stringify(spec);
  useEffect(() => {
    if (!spec) return;
    let live = true;
    let url: string | null = null;
    slapImage(spec)
      .then((blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setImg({
          url,
          file: new File([blob], `mad-monkey-winner-${id}.jpg`, { type: "image/jpeg" }),
        });
      })
      .catch(() => undefined);
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
    // The spec is the story: a new spec is a new picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, id]);
  return img;
}

export function WinnerCards({
  demo,
  photo,
  giveawayUrl,
}: {
  demo?: boolean | undefined;
  photo: string;
  giveawayUrl: string | null;
}) {
  const q = useMyWinners(demo);
  const { uni } = useMyUni(demo);
  const { first } = useAmbassadorFirstName(demo);
  const winners = q.data?.winners ?? [];
  if (!winners.length || !uni) return null;
  const creator = creatorFor(uni.slug);
  const who = {
    ambassador: first || "your ambassador",
    uni: q.data?.uni?.name ?? (creator ? uni.name : uniShort(uni)),
    uniSlug: uni.slug ?? null,
  };
  return (
    <>
      {winners.map((w) => (
        <WinnerCard key={w.drawId} w={w} who={who} photo={photo} link={giveawayUrl} />
      ))}
    </>
  );
}

function WinnerCard({
  w,
  who,
  photo,
  link,
}: {
  w: UniWinner;
  who: { ambassador: string; uni: string; uniSlug: string | null };
  photo: string;
  link: string | null;
}) {
  const dm = winnerDm(w, who);
  const post = winnerAnnouncement(w, who, link);
  const spec: SlapSpec = {
    look: "calm",
    theme: "teal",
    photo,
    tape: post.tape,
    burst: "",
    head: [{ text: post.head[0] }, { text: post.head[1] }],
    rows: post.rows,
    pill: post.pill,
    cta: post.cta,
  };
  const img = useWinnerStory(spec, w.drawId);
  const copy = async (text: string, what: string) => {
    if (await copyText(text)) toast.success(`${what} copied`);
  };
  return (
    <section className="amb-card-dark p-5 sm:p-7" aria-label={`Your ${w.month} winner`}>
      <div className="amb-eyebrow text-[#FFB238]">
        Your {w.month} winner 🎉{w.shared ? " · the every-uni draw" : ""}
      </div>
      <h2 className="amb-title mt-2 text-[26px] sm:text-[30px]">
        {w.first}
        {w.instagram ? ` (@${w.instagram})` : ""}
      </h2>
      <p className="mt-1 text-[14.5px] text-[#E7F0EC]">
        Won {w.prize.charAt(0).toLowerCase() + w.prize.slice(1)}.{" "}
        {w.status === "confirmed"
          ? "Mad Monkey has checked them. ✅"
          : "They don't know yet: you tell them."}
      </p>

      <ol className="mt-5 grid gap-4">
        <li>
          <div className="text-[15px] font-bold text-white">1. DM {w.first} on Instagram</div>
          <div className="mt-2 rounded-2xl bg-white p-4 text-[14px] leading-[1.55] text-[#0E2B26] whitespace-pre-wrap">
            {dm}
          </div>
          <div className="mt-2 flex gap-2 flex-wrap">
            <button
              type="button"
              className="amb-btn amb-btn-amber amb-btn-sm"
              onClick={() => copy(dm, "Message")}
            >
              <Copy className="h-4 w-4" /> Copy the message
            </button>
            {w.instagram && (
              <a
                href={`https://instagram.com/${encodeURIComponent(w.instagram)}`}
                target="_blank"
                rel="noreferrer"
                className="amb-btn amb-btn-line amb-btn-sm"
              >
                <Instagram className="h-4 w-4" /> Open @{w.instagram}
              </a>
            )}
          </div>
          {!w.instagram && (
            <p className="mt-2 text-[13px] text-[#E7F0EC]">
              They didn&apos;t leave an Instagram. Ask Ewan in the Concierge and he&apos;ll get the
              message to them.
            </p>
          )}
        </li>
        <li>
          <div className="text-[15px] font-bold text-white">2. They claim it with Mad Monkey</div>
          <p className="mt-1 text-[14px] leading-[1.5] text-[#E7F0EC]">
            <Mail className="inline h-4 w-4 mr-1 -mt-0.5" />
            They email <b className="text-white">{CLAIM.email}</b> and mention{" "}
            <b className="text-white">{CLAIM.phrase}</b>. Customer service books their stay. They
            need to reply to you within {REPLY_HOURS} hours, and take the nights before {w.takeBy}.
          </p>
        </li>
        <li>
          <div className="text-[15px] font-bold text-white">
            3. Once they say yes to their name, post this
          </div>
          <p className="mt-1 text-[13px] text-[#E7F0EC]">
            First name and Instagram only. If they&apos;d rather not be named, post &ldquo;{w.month}
            &apos;s winner has been told!&rdquo; instead.
          </p>
          <div className="mt-3 flex gap-4 items-start flex-wrap">
            <div className="relative w-[150px] shrink-0 overflow-hidden rounded-[18px] bg-black/30 aspect-[9/16]">
              {img ? (
                <img
                  src={img.url}
                  alt={`${w.first}'s winner story`}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                <span className="absolute inset-0 animate-pulse bg-white/5" />
              )}
            </div>
            <div className="flex-1 min-w-[200px] grid gap-2">
              <button
                type="button"
                className="amb-btn amb-btn-amber amb-btn-sm"
                onClick={async () =>
                  img ? await saveFiles([img.file]) : toast("One sec, it's still being made.")
                }
              >
                <Download className="h-4 w-4" /> Save the story
              </button>
              <div className="rounded-2xl bg-white/10 p-3 text-[13.5px] leading-[1.5] text-white whitespace-pre-wrap">
                {post.caption}
              </div>
              <button
                type="button"
                className="amb-btn amb-btn-line amb-btn-sm"
                onClick={() => copy(post.caption, "Caption")}
              >
                <Copy className="h-4 w-4" /> Copy the caption
              </button>
              <p className="text-[12.5px] text-[#E7F0EC]">
                Tag {w.instagram ? `@${w.instagram}` : "them"} and @madmonkeyhostels, and add a link
                sticker with your giveaway link.
              </p>
            </div>
          </div>
        </li>
      </ol>
    </section>
  );
}
