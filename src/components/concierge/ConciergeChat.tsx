import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import {
  Btn,
  Empty,
  Icon,
  Panel,
  Pending,
  SkeletonBubbles,
  SkeletonRows,
  Tag,
  Tip,
  cn,
  toast,
} from "@/components/desk/kit";
import { ConciergeReply } from "@/components/concierge/Reply";
import {
  MAX_SHOTS,
  callConcierge,
  isShotOnly,
  shotLabel,
  shrinkImage,
  type ConciergeMessage,
  type Shot,
  type Thread,
} from "@/lib/concierge";
import { db } from "@/lib/db";
import { timeAgo, shortDate } from "@/lib/desk";
import { useAuth } from "@/lib/auth";
import { useLiveTables } from "@/lib/realtime";

type Props = {
  mode: "direct" | "ambassador";
  starters: readonly (readonly [string, string])[];
  intro: string;
  testUniversity?: string | undefined;
  /** Deal coach: the same Concierge, but it reads the room first and decides whether to hold their hand or close. */
  coach?: boolean | undefined;
  placeholder?: string | undefined;
  /** A question to put in the box ready to send (the portal's Today page links here with one). Never sent by itself. */
  prefill?: string | undefined;
};

async function loadMessages(threadId: string) {
  const { data, error } = await db
    .from("concierge_messages")
    .select("*")
    .eq("thread_id", threadId)
    .order("created_at");
  if (error) throw error;
  return data as ConciergeMessage[];
}

/** The Concierge: chats on the left, the conversation on the right. Shared by Ewan's desk and the ambassador portal. */
export function ConciergeChat({
  mode,
  starters,
  intro,
  testUniversity,
  coach,
  placeholder,
  prefill,
}: Props) {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  // The open chat lives in the address (?chat=…), so a chat can be bookmarked, shared to yourself or reopened after a reload.
  const [threadId, setThreadIdState] = useState<string | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("chat");
    if (id) setThreadIdState(id);
  }, []);
  function setThreadId(id: string | null) {
    setThreadIdState(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("chat", id);
    else url.searchParams.delete("chat");
    window.history.replaceState(window.history.state, "", url);
  }
  const [text, setText] = useState(prefill ?? "");
  useEffect(() => {
    if (!prefill) return;
    setText(prefill);
    // Once it's in the box it's theirs: a reload shouldn't put it back.
    const url = new URL(window.location.href);
    if (url.searchParams.has("ask")) {
      url.searchParams.delete("ask");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [prefill]);
  // Screenshots waiting to go with the next message: a student's DM, a comment, a post they want feedback on.
  const [shots, setShots] = useState<Shot[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  // The question being answered, and the last message on screen when it was sent. Once that changes the
  // question itself has landed (realtime brings it before the answer), so its stand-in bubble goes.
  const [pending, setPending] = useState<{
    text: string;
    after: string | null;
    shots: Shot[];
  } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const userId = session?.user.id;

  useLiveTables(["concierge_threads", "concierge_messages"], [["cthreads"], ["cmessages"]]);

  const threadsQ = useQuery({
    queryKey: ["cthreads", userId, mode],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await db
        .from("concierge_threads")
        .select("*")
        .eq("user_id", userId!)
        .eq("mode", mode)
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .limit(50);
      if (error) throw error;
      return data as Thread[];
    },
  });
  // Coach chats are titled "Coach: ..." so the Concierge and the coach each keep their own list.
  const threads = threadsQ.data?.filter((t) => (t.title ?? "").startsWith("Coach: ") === !!coach);

  const messagesQ = useQuery({
    queryKey: ["cmessages", threadId],
    enabled: !!threadId,
    queryFn: () => loadMessages(threadId!),
  });
  const messages = messagesQ.data;

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages?.length, pending]);

  const send = useMutation({
    mutationFn: async ({ message, shots: images }: { message: string; shots: Shot[] }) =>
      callConcierge<{ thread_id: string; reply: string }>({
        action: "chat",
        mode,
        thread_id: threadId,
        message,
        ...(images.length
          ? { images: images.map((i) => ({ media_type: i.media_type, data: i.data })) }
          : {}),
        ...(coach ? { coach: true } : {}),
        ...(testUniversity ? { test_university: testUniversity } : {}),
      }),
    onMutate: ({ message, shots: images }) =>
      setPending({ text: message, after: messages?.at(-1)?.id ?? null, shots: images }),
    // Load the conversation with the answer in it (and the chat list with its title) before the
    // "writing" bubble goes, so the chat never blanks between the question and the answer.
    onSuccess: async (r) => {
      await Promise.all([
        queryClient.fetchQuery({
          queryKey: ["cmessages", r.thread_id],
          queryFn: () => loadMessages(r.thread_id),
        }),
        queryClient.refetchQueries({ queryKey: ["cthreads", userId, mode] }),
      ]).catch(() => undefined);
      setThreadId(r.thread_id);
    },
    // Nothing typed is lost: the message and its screenshots go back in the box to try again.
    onError: (e, { message, shots: images }) => {
      toast.error(e.message);
      setText((t) => t || message);
      setShots((s) => (s.length ? s : images));
    },
    onSettled: () => setPending(null),
  });

  const conclude = useMutation({
    mutationFn: async (id: string) => callConcierge({ action: "conclude", thread_id: id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cthreads"] }),
  });

  function submit(m: string, withShots = true) {
    const v = m.trim();
    const images = withShots ? shots : [];
    if ((!v && !images.length) || send.isPending) return;
    setText("");
    if (withShots) setShots([]);
    send.mutate({ message: v, shots: images });
  }

  async function addShots(files: Iterable<File>) {
    const list = [...files].filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    const room = MAX_SHOTS - shots.length;
    if (room <= 0) return toast.error(`Up to ${MAX_SHOTS} screenshots at a time.`);
    if (list.length > room)
      toast.error(`Up to ${MAX_SHOTS} screenshots at a time, so only the first ${room} went in.`);
    try {
      const made = await Promise.all(list.slice(0, room).map(shrinkImage));
      setShots((s) => [...s, ...made].slice(0, MAX_SHOTS));
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  function newChat() {
    if (threadId) conclude.mutate(threadId);
    setThreadId(null);
    setText("");
  }

  const current = threads?.find((t) => t.id === threadId) ?? null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-start">
      <Panel className="overflow-hidden hidden lg:block">
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 h-11">
          <span className="text-[13px] font-medium text-ink">Chats</span>
          <Btn size="sm" onClick={newChat} tip="Start a fresh chat. Old chats stay saved.">
            <Icon name="plus" className="w-3.5 h-3.5" />
            New
          </Btn>
        </div>
        {!threads ? (
          <Pending query={threadsQ}>
            <SkeletonRows rows={4} />
          </Pending>
        ) : !threads.length ? (
          <div className="px-4 py-6 text-[12.5px] text-muted">No chats yet.</div>
        ) : (
          <div className="max-h-[640px] overflow-y-auto">
            {threads.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThreadId(t.id)}
                className={cn("row", threadId === t.id && "selected")}
              >
                <div className="min-w-0 flex-1 py-2">
                  <div className="text-[13px] text-ink truncate">{t.title || "Untitled"}</div>
                  <div className="text-[11.5px] text-muted">
                    {timeAgo(t.last_message_at ?? t.created_at)} · {t.message_count} messages
                  </div>
                </div>
                {t.status === "concluded" && (
                  <Tag tone="muted" dot={false}>
                    Closed
                  </Tag>
                )}
              </button>
            ))}
          </div>
        )}
      </Panel>

      <Panel className="flex flex-col min-h-[600px]">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 h-11">
          <span className="text-[13px] font-medium text-ink truncate">
            {current?.title?.replace(/^Coach: /, "") ??
              (coach
                ? "What did they say?"
                : mode === "direct"
                  ? "New traveller message"
                  : "New student question")}
          </span>
          <div className="flex items-center gap-2">
            {current && (
              <span className="text-[12px] text-muted hidden sm:inline">
                {shortDate(current.created_at)}
              </span>
            )}
            {/* Phones don't have room for the chat list, so earlier chats are a picker here. */}
            {!!threads?.length && (
              <select
                className="input h-7 w-36 text-[12.5px] lg:hidden"
                aria-label="Earlier chats"
                value={threadId ?? ""}
                onChange={(e) => setThreadId(e.target.value || null)}
              >
                <option value="">Earlier chats</option>
                {threads.map((t) => (
                  <option key={t.id} value={t.id}>
                    {(t.title || "Untitled").slice(0, 40)}
                  </option>
                ))}
              </select>
            )}
            <Btn size="sm" className="lg:hidden" onClick={newChat}>
              <Icon name="plus" className="w-3.5 h-3.5" />
              New
            </Btn>
          </div>
        </div>
        <div
          ref={scroller}
          className="flex-1 overflow-y-auto p-4 space-y-5 max-h-[calc(100vh-280px)] min-h-[380px]"
        >
          {!threadId && !pending && (
            <div className="space-y-4">
              <Empty
                text={intro}
                hint={
                  coach
                    ? "Paste what they said or the whole chat, or add a screenshot. The coach tells you where they are, whether to hold their hand or close, and what to send. It checks every price and date."
                    : mode === "direct"
                      ? "Paste the message exactly as it came in. The Concierge checks live prices and dates on the Mad Monkey site before it answers."
                      : "Ask anything: a reply for a student, what to post, a caption or a TikTok script, how you're doing. Paste a message or add a screenshot. Every price and date is checked live."
                }
              />
              <div data-tour="starters" className="flex flex-wrap justify-center gap-2">
                {starters.map(([q, tip]) => (
                  <Tip key={q} text={tip}>
                    <button
                      type="button"
                      onClick={() => submit(q, false)}
                      className="text-[12.5px] text-secondary bg-surface-2 hover:bg-surface-3 rounded-full px-3 h-7"
                    >
                      {q}
                    </button>
                  </Tip>
                ))}
              </div>
            </div>
          )}
          {threadId && !messages && (
            <Pending query={messagesQ}>
              <SkeletonBubbles n={4} />
            </Pending>
          )}
          {messages?.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="flex justify-end">
                <div className="bubble out whitespace-pre-wrap">
                  {!!m.meta?.images && (
                    <div className="flex items-center gap-1.5 text-[12px] text-white/75">
                      <Icon name="image" className="w-3.5 h-3.5" />
                      {shotLabel(m.meta.images)}
                    </div>
                  )}
                  {!(m.meta?.images && isShotOnly(m.body)) && m.body}
                </div>
              </div>
            ) : (
              <div key={m.id} className="flex">
                <ConciergeReply message={m} />
              </div>
            ),
          )}
          {pending && (
            <>
              {(messages?.at(-1)?.id ?? null) === pending.after && (
                <div className="flex justify-end">
                  <div className="bubble out whitespace-pre-wrap space-y-1.5">
                    {!!pending.shots.length && (
                      <div className="flex gap-1.5 justify-end">
                        {pending.shots.map((i) => (
                          <img
                            key={i.id}
                            src={i.url}
                            alt="Screenshot"
                            className="h-16 w-12 rounded-md object-cover"
                          />
                        ))}
                      </div>
                    )}
                    {pending.text && <div>{pending.text}</div>}
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2 text-[12.5px] text-muted">
                <span
                  className="h-2 w-2 rounded-full bg-violet-soft"
                  style={{ animation: "breathe 1.4s ease-in-out infinite" }}
                />
                {coach
                  ? "Reading the room"
                  : pending.shots.length
                    ? "Reading your screenshot"
                    : "Working on it"}
              </div>
            </>
          )}
        </div>
        <div className="border-t border-line p-3 space-y-2">
          {!!shots.length && (
            <div className="flex flex-wrap gap-2">
              {shots.map((i) => (
                <div key={i.id} className="relative">
                  <img
                    src={i.url}
                    alt="Screenshot to send"
                    className="h-16 w-12 rounded-lg object-cover border border-line"
                  />
                  <button
                    type="button"
                    aria-label="Remove this screenshot"
                    onClick={() => setShots((s) => s.filter((x) => x.id !== i.id))}
                    className="absolute -top-1.5 -right-1.5 h-5 w-5 grid place-items-center rounded-full bg-ink text-white"
                  >
                    <Icon name="x" className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2">
            <textarea
              className="input text-[14px]"
              rows={3}
              placeholder={
                placeholder ??
                (mode === "direct"
                  ? "Paste the traveller's message, or ask a question"
                  : "Ask anything, paste what a student said, or add a screenshot")
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
              onPaste={(e) => {
                const files = [...e.clipboardData.files];
                if (files.some((f) => f.type.startsWith("image/"))) void addShots(files);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                if (!e.dataTransfer.files.length) return;
                e.preventDefault();
                void addShots(e.dataTransfer.files);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  submit(text);
                }
              }}
            />
            <div className="flex flex-col gap-1.5">
              <input
                ref={picker}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void addShots(e.target.files);
                  e.target.value = "";
                }}
              />
              <Btn
                className="h-9"
                onClick={() => picker.current?.click()}
                disabled={send.isPending || shots.length >= MAX_SHOTS}
                tip="Add a screenshot: a student's DM, a comment, or a post you'd like feedback on. You can also paste one in."
              >
                <Icon name="image" />
              </Btn>
              <Btn
                variant="primary"
                className="h-9"
                onClick={() => submit(text)}
                disabled={send.isPending || (!text.trim() && !shots.length)}
                tip="Cmd and Enter also sends."
              >
                <Icon name="arrow" />
              </Btn>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}
