import { ImagePlus, X } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { cn, toast } from "@/components/desk/kit";
import { Heading, useSheet } from "@/components/portal/amb";
import { usePostLog } from "@/components/portal/Streak";
import { saveFiles } from "@/lib/save-files";
import { slapImage } from "@/lib/slap";
import type { KitStory, Recipe } from "@/lib/story-kit";

// The top of Ready to post (Ewan, 20 Nov 2026: "next level"): today's story, stories that start chats, The Reveal,
// stories with their own photo, today's numbers and three reel recipes. Every story is drawn on the phone (slap.ts) for
// their own trip and comes with what to do once it's up, ending with the message to send everyone who answers.

type Img = { url: string; file: File };

/** The story as a picture and a file to save. Made once it's near the screen, one at a time (slapImage). */
function useStoryImage(story: KitStory, ready: boolean): Img | null {
  const [img, setImg] = useState<Img | null>(null);
  const key = JSON.stringify(story.spec);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    let url: string | null = null;
    setImg(null);
    slapImage(story.spec)
      .then((blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setImg({
          url,
          file: new File([blob], `mad-monkey-${story.id}.jpg`, { type: "image/jpeg" }),
        });
      })
      .catch(() => undefined);
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
    // The spec is the story: a new spec is a new picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);
  return img;
}

/** True once the element has come near the screen, and stays true. */
function useNear<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return;
    if (typeof IntersectionObserver === "undefined") return setNear(true);
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), {
      rootMargin: "600px 0px",
    });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);
  return [ref, near];
}

function StoryPicture({
  img,
  title,
  className,
  overlay,
}: {
  img: Img | null;
  title: string;
  className?: string;
  overlay?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[18px] bg-[#0a0a0a] aspect-[9/16] shadow-[0_18px_40px_-22px_rgba(0,0,0,0.6)]",
        className,
      )}
    >
      {img ? (
        <img
          src={img.url}
          alt={`${title} story`}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <span className="absolute inset-0 animate-pulse bg-white/5" />
      )}
      {overlay}
    </div>
  );
}

async function save(img: Img | null) {
  if (!img) return toast("One sec, it's still being made.");
  await saveFiles([img.file]);
}

function PostedButton({
  story,
  demo,
  dark,
}: {
  story: KitStory;
  demo?: boolean | undefined;
  dark?: boolean;
}) {
  const log = usePostLog(demo);
  return (
    <button
      type="button"
      className={cn("amb-btn amb-btn-sm", dark ? "amb-btn-glass" : "amb-btn-line")}
      disabled={!log.canLog}
      title={log.canLog ? undefined : "Only the ambassador can tick their own posts"}
      onClick={() => {
        void log.log(`kit:${story.id}`);
        toast.success("Nice one. Now message everyone who answers 🙌");
      }}
    >
      I posted it
    </button>
  );
}

function Steps({ steps, dark }: { steps: string[]; dark?: boolean }) {
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3 text-[14px] leading-[1.5]">
          <span
            className={cn(
              "mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold",
              dark
                ? "bg-[var(--amb-amber)] text-[var(--amb-canopy)]"
                : "bg-[var(--amb-canopy)] text-[var(--amb-mist)]",
            )}
          >
            {i + 1}
          </span>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function CopyBox({ label, text, dark }: { label: string; text: string; dark?: boolean }) {
  return (
    <div
      className={cn("rounded-2xl p-3.5 space-y-1.5", dark ? "bg-white/10" : "bg-[var(--amb-mist)]")}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn("amb-eyebrow", dark ? "opacity-80" : "text-[#0B6B60]")}>{label}</span>
        <CopyBtn text={text} />
      </div>
      <p className="text-[13.5px] leading-[1.55] whitespace-pre-wrap break-words">{text}</p>
    </div>
  );
}

/** Today's story: one to post, why, how, and what to send everyone who answers. */
export function PostToday({
  story,
  link,
  demo,
}: {
  story: KitStory;
  link: string;
  demo?: boolean | undefined;
}) {
  const img = useStoryImage(story, true);
  const day = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    timeZone: "Europe/London",
  }).format(new Date());
  return (
    <section className="amb-card-dark p-5 sm:p-7" data-tour="post-today">
      <div className="amb-eyebrow text-[var(--amb-amber)]">Post today · {day}</div>
      <div className="mt-4 grid gap-6 min-[640px]:grid-cols-[230px_1fr] items-start">
        <StoryPicture
          img={img}
          title={story.title}
          className="w-[210px] min-[640px]:w-[230px] mx-auto"
        />
        <div className="min-w-0 space-y-5">
          <div>
            <h2 className="amb-display text-[32px] sm:text-[40px]">{story.title}</h2>
            <p className="mt-2 text-[15px] leading-[1.55] opacity-80">{story.why}</p>
          </div>
          <Steps steps={story.steps} dark />
          <CopyBox
            label={
              story.link
                ? "Your giveaway link, for the link sticker"
                : "Your trip link, for the link sticker"
            }
            text={story.link ?? link}
            dark
          />
          <CopyBox label="Then send everyone who answers" text={story.dm} dark />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="amb-btn amb-btn-amber"
              disabled={!img}
              onClick={() => void save(img)}
            >
              {img ? "Save to my phone" : "Making it…"}
            </button>
            <PostedButton story={story} demo={demo} dark />
          </div>
          <p className="text-[12.5px] opacity-70">
            Best tonight, between 7 and 9pm, when your mates are on their phones.
          </p>
        </div>
      </div>
    </section>
  );
}

/** A story in a row: its picture, its name, Save, and How to post (a sheet with the steps and the message). */
function StoryCard({
  story,
  link,
  demo,
  locked,
}: {
  story: KitStory;
  link: string;
  demo?: boolean | undefined;
  locked?: string | undefined;
}) {
  const img = useStoryImage(story, useContext(RowNear));
  const [open, setOpen] = useState(false);
  return (
    <div className="w-[150px] sm:w-[168px] shrink-0 snap-start flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block w-full text-left"
        aria-label={`How to post ${story.title}`}
      >
        <StoryPicture
          img={img}
          title={story.title}
          overlay={
            locked ? (
              <span className="absolute inset-x-2 bottom-2 rounded-xl bg-black/70 px-2 py-1.5 text-center text-[11.5px] font-semibold text-white">
                {locked}
              </span>
            ) : null
          }
        />
      </button>
      <div className="text-[13.5px] font-semibold leading-snug text-ink">{story.title}</div>
      {story.sticker && (
        <span className="amb-chip amb-chip-mist self-start">{story.sticker.kind}</span>
      )}
      {/* Stacked: side by side they don't fit a card on a phone. At the bottom, so they line up along the row. */}
      <div className="mt-auto grid gap-1.5">
        <button
          type="button"
          className="amb-btn amb-btn-sm amb-btn-canopy w-full"
          disabled={!img || !!locked}
          onClick={() => void save(img)}
        >
          Save
        </button>
        <button
          type="button"
          className="amb-btn amb-btn-sm amb-btn-line w-full"
          onClick={() => setOpen(true)}
        >
          How to post
        </button>
      </div>
      {open && (
        <HowToPost
          story={story}
          img={img}
          link={link}
          demo={demo}
          locked={locked}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

function HowToPost({
  story,
  img,
  link,
  demo,
  locked,
  onClose,
}: {
  story: KitStory;
  img: Img | null;
  link: string;
  demo?: boolean | undefined;
  locked?: string | undefined;
  onClose: () => void;
}) {
  const sheet = useSheet(onClose);
  return (
    <>
      <div className="amb-sheet-backdrop" onClick={onClose} aria-hidden />
      <div
        ref={sheet}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`How to post ${story.title}`}
        className="amb-sheet outline-none md:!w-[440px]"
      >
        <div className="amb-sheet-grip" />
        <div className="flex items-start gap-3 pb-4">
          <div className="min-w-0 flex-1">
            <div className="amb-title text-[22px]">{story.title}</div>
            <p className="mt-1 text-[13.5px] leading-[1.5] text-secondary">{story.why}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-white grid place-items-center shrink-0"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-[120px_1fr] gap-4 items-start">
          <StoryPicture img={img} title={story.title} />
          <Steps steps={story.steps} />
        </div>
        <div className="mt-4 space-y-3">
          <CopyBox
            label={
              story.link
                ? "Your giveaway link, for the link sticker"
                : "Your trip link, for the link sticker"
            }
            text={story.link ?? link}
          />
          <CopyBox label="Then send everyone who answers" text={story.dm} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="amb-btn amb-btn-canopy"
            disabled={!img || !!locked}
            onClick={() => void save(img)}
          >
            {locked ?? (img ? "Save to my phone" : "Making it…")}
          </button>
          <PostedButton story={story} demo={demo} />
        </div>
      </div>
    </>
  );
}

/** True once the row has come near the screen. Then every card in it starts drawing, in order, so a swipe along the
 *  row never meets a blank (cards off to the side never count as near on their own: the row clips them). */
const RowNear = createContext(true);

function Row({ children }: { children: ReactNode }) {
  const [ref, near] = useNear<HTMLDivElement>();
  return (
    <div ref={ref} className="-mx-4 flex snap-x gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      <RowNear.Provider value={near}>{children}</RowNear.Provider>
    </div>
  );
}

export function ChatStories({
  stories,
  link,
  demo,
}: {
  stories: KitStory[];
  link: string;
  demo?: boolean | undefined;
}) {
  return (
    <section className="amb-card p-5 sm:p-6 space-y-4">
      <Heading
        title="Stories that start chats"
        sub="Polls, a quiz and questions. Each one comes with the message to send everyone who answers: that's how a post turns into a crew."
      />
      <Row>
        {stories.map((s) => (
          <StoryCard key={s.id} story={s} link={link} demo={demo} />
        ))}
      </Row>
    </section>
  );
}

/** The Christmas Trip Giveaway push (Ewan, 11 Dec 2026: "we need a big effort for the Christmas giveaway"): real people
 *  having a good time and a few stickers (snap.ts), then the clips to post (`children`). */
export function ChristmasGiveawayStories({
  stories,
  link,
  drawn,
  demo,
  children,
}: {
  stories: KitStory[];
  link: string;
  /** "Christmas Day". */
  drawn: string;
  demo?: boolean | undefined;
  children?: ReactNode;
}) {
  return (
    <section className="amb-card p-5 sm:p-6 space-y-4">
      <Heading
        title="The Christmas Trip Giveaway 🎁"
        sub={`Drawn on ${drawn}. Real trips, real people, a few words. Post one every day till Christmas Eve, tag @madmonkeyhostels, and message everyone who replies.`}
      />
      <div className="amb-eyebrow text-[#0B6B60]">Stories · your giveaway link on each</div>
      <Row>
        {stories.map((s) => (
          <StoryCard key={s.id} story={s} link={link} demo={demo} />
        ))}
      </Row>
      {children}
    </section>
  );
}

/** Christmas, 1 December to 6 January: the 12 days of Christmas, one a day from the 13th, and the rest of the season. */
export function ChristmasStories({
  twelve,
  more,
  link,
  demo,
}: {
  twelve: KitStory[];
  more: KitStory[];
  link: string;
  demo?: boolean | undefined;
}) {
  return (
    <section className="amb-card p-5 sm:p-6 space-y-4">
      <Heading
        title="Christmas 🎄"
        sub="Everyone's home, on the sofa, on their phones. A trip on the Christmas list is easier to ask for than a lump sum."
      />
      {twelve.length > 0 && (
        <>
          <div className="amb-eyebrow text-[#0B6B60]">
            The 12 days of Christmas · one a day, 13 to 24 December
          </div>
          <Row>
            {twelve.map((s) => (
              <StoryCard key={s.id} story={s} link={link} demo={demo} />
            ))}
          </Row>
        </>
      )}
      <div className="amb-eyebrow text-[#0B6B60]">
        The list, the poll, Christmas Day and New Year
      </div>
      <Row>
        {more.map((s) => (
          <StoryCard key={s.id} story={s} link={link} demo={demo} />
        ))}
      </Row>
    </section>
  );
}

export function RevealSeries({
  stories,
  link,
  demo,
}: {
  stories: KitStory[];
  link: string;
  demo?: boolean | undefined;
}) {
  if (!stories.length) return null;
  return (
    <section className="amb-card p-5 sm:p-6 space-y-4">
      <Heading
        title="The Reveal"
        sub={`One day of your trip a week, ${stories.length} in all. Post them in order and people start counting down with you.`}
      />
      <Row>
        {stories.map((s) => (
          <StoryCard key={s.id} story={s} link={link} demo={demo} />
        ))}
      </Row>
    </section>
  );
}

export function LiveStories({
  stories,
  link,
  demo,
}: {
  stories: KitStory[];
  link: string;
  demo?: boolean | undefined;
}) {
  return (
    <section className="amb-card p-5 sm:p-6 space-y-4">
      <Heading
        title="Today's numbers"
        sub="Made with today's countdown, weekly price and spots. Post a fresh one when they change."
      />
      <Row>
        {stories.map((s) => (
          <StoryCard key={s.id} story={s} link={link} demo={demo} />
        ))}
      </Row>
    </section>
  );
}

/** Their own photo in the story. It stays on their phone: nothing is uploaded. */
export function SelfieStories({
  build,
  link,
  demo,
}: {
  build: (photo: string | null) => KitStory[];
  link: string;
  demo?: boolean | undefined;
}) {
  const [photo, setPhoto] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo)), [photo]);
  const stories = build(photo);
  return (
    <section className="amb-card p-5 sm:p-6 space-y-4">
      <Heading
        title="Your face on it"
        sub="Add a photo of you and it goes into the story. People trust a mate more than a brand. Your photo stays on your phone."
      />
      <button
        type="button"
        className="amb-btn amb-btn-sm amb-btn-amber"
        onClick={() => input.current?.click()}
      >
        <ImagePlus className="h-4 w-4" />
        {photo ? "Change photo" : "Add your photo"}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setPhoto(URL.createObjectURL(f));
          e.target.value = "";
        }}
      />
      <Row>
        {stories.map((s) => (
          <StoryCard
            key={s.id}
            story={s}
            link={link}
            demo={demo}
            locked={photo ? undefined : "Add your photo first"}
          />
        ))}
      </Row>
    </section>
  );
}

export function ReelRecipes({ recipes }: { recipes: Recipe[] }) {
  return (
    <section className="amb-card p-5 sm:p-6 space-y-4">
      <Heading
        title="Reel recipes"
        sub="Three reels you can film in ten minutes. The trip clips are in Videos, further down."
      />
      <div className="grid grid-cols-1 min-[900px]:grid-cols-3 gap-4 items-start">
        {recipes.map((r) => (
          <div key={r.id} className="amb-card-mist p-4 space-y-3">
            <div>
              <div className="amb-title text-[19px]">{r.title}</div>
              <p className="mt-1 text-[13px] leading-[1.5] text-secondary">{r.why}</p>
            </div>
            <div>
              <div className="amb-eyebrow text-[#0B6B60] mb-1.5">Film this</div>
              <ol className="list-decimal pl-5 space-y-1 text-[13.5px] leading-[1.5]">
                {r.shots.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>
            <div>
              <div className="amb-eyebrow text-[#0B6B60] mb-1.5">Words on screen</div>
              <div className="flex flex-wrap gap-1.5">
                {r.onScreen.map((w, i) => (
                  <span
                    key={i}
                    className="rounded-lg bg-white px-2 py-1 text-[12.5px] font-semibold"
                  >
                    {w}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-[13px] leading-[1.5]">
              <b>Sound:</b> {r.sound}
            </p>
            <CopyBox label="Caption" text={r.caption} />
          </div>
        ))}
      </div>
    </section>
  );
}
