import { CopyBtn } from "@/components/concierge/Reply";
import { Panel, PanelHeader } from "@/components/desk/kit";
import { ANNOUNCE_CAPTION, ANNOUNCE_STORY, fillLaunch } from "@/lib/launch";

// Owen's video, made for Mad Monkey (Mad Monkey paid for it and owns it, Cai, 26 Oct 2026), cut three ways for phones.
// How they were made: docs/student-sites/announcement.
const VIDEOS = [
  {
    file: "mad-monkey-ambassador-story.mp4",
    poster: "poster-story.jpg",
    label: "Story, Reel or TikTok",
    shape: "Full screen, 9:16",
    tall: true,
  },
  {
    file: "mad-monkey-ambassador-post.mp4",
    poster: "poster-post.jpg",
    label: "Feed post",
    shape: "4:5",
    tall: false,
  },
  {
    file: "mad-monkey-trip-video.mp4",
    poster: "poster-trip-video.jpg",
    label: "The video on its own",
    shape: "No words on it, for anything else",
    tall: false,
  },
] as const;
const BASE = "/ambassador/videos";

/** "I'm officially a Mad Monkey ambassador": the video to post the day they join, and the words to go with it. */
export function AnnounceVideo({ uni }: { uni: string }) {
  const words = { uni, link: null };
  return (
    <Panel>
      <PanelHeader
        title="Announce you're an ambassador"
        tip="Post it the day you join. Mad Monkey made the video, so it's yours to use."
      />
      <div className="p-4 space-y-4">
        <p className="text-[13.5px] leading-[1.55] text-secondary">
          Post it on your feed and your story the day you join, and tag @madmonkeyhostels in both.
          Mad Monkey made the video, so it&apos;s yours to use.
        </p>
        <div className="grid grid-cols-1 min-[700px]:grid-cols-3 gap-4 items-start">
          {VIDEOS.map((v) => (
            <div key={v.file} className="space-y-2">
              <video
                src={`${BASE}/${v.file}`}
                poster={`${BASE}/${v.poster}`}
                controls
                playsInline
                preload="none"
                className={`w-full rounded-xl sq bg-black ${v.tall ? "aspect-[9/16]" : ""}`}
              />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-ink">{v.label}</div>
                  <div className="text-[12px] text-muted">{v.shape}</div>
                </div>
                <a
                  href={`${BASE}/${v.file}`}
                  download
                  className="btn-base border-line-strong bg-surface text-ink hover:bg-surface-2 h-7 px-2.5 text-[12.5px] shrink-0"
                >
                  Download
                </a>
              </div>
            </div>
          ))}
        </div>
        {[
          { label: "Caption", where: "Instagram post or TikTok", text: fillLaunch(ANNOUNCE_CAPTION, words) },
          { label: "Story", where: "With a question box sticker", text: fillLaunch(ANNOUNCE_STORY, words) },
        ].map((c) => (
          <div key={c.label} className="rounded-xl sq bg-surface-2 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-secondary">
                {c.label} · {c.where}
              </span>
              <CopyBtn text={c.text} />
            </div>
            <p className="text-[14px] leading-[1.6] text-ink whitespace-pre-wrap">{c.text}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}
