import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";

import { Btn, Empty, Headline, Icon, Panel, SkeletonRows, Tag, toast } from "@/components/desk/kit";
import { ConciergeReply } from "@/components/concierge/Reply";
import type { ConciergeMessage, Thread } from "@/lib/concierge";
import { db } from "@/lib/db";
import { shortDate } from "@/lib/desk";

export const Route = createFileRoute("/_desk/transcripts/$threadId")({
  component: Transcript,
});

function Transcript() {
  const { threadId } = Route.useParams();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ["transcript", threadId],
    queryFn: async () => {
      const [{ data: t, error }, { data: m }] = await Promise.all([
        db.from("concierge_threads").select("*, advisors(name)").eq("id", threadId).maybeSingle(),
        db.from("concierge_messages").select("*").eq("thread_id", threadId).order("created_at"),
      ]);
      if (error) throw error;
      return { thread: t as (Thread & { advisors: { name: string } | null }) | null, messages: (m ?? []) as ConciergeMessage[] };
    },
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("concierge_threads").delete().eq("id", threadId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Chat deleted.");
      navigate({ to: "/ambassadors" });
    },
    onError: (e) => toast.error(e.message),
  });

  const t = data?.thread;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title={t?.title ?? "Chat"} sub={t ? `${t.advisors?.name ?? "Ewan"} · ${t.mode === "direct" ? "Direct mode" : "Ambassador mode"} · started ${shortDate(t.created_at)} · ${t.message_count} messages` : undefined} />
        <div className="flex items-center gap-2">
          {t && <Tag tone={t.status === "concluded" ? "muted" : "violet"}>{t.status === "concluded" ? "Closed" : "Open"}</Tag>}
          <Link to="/ambassadors" className="btn-base border-line-strong bg-surface text-ink hover:bg-surface-2">Ambassadors <Icon name="arrow" className="w-3.5 h-3.5" /></Link>
          <Btn variant="danger" onClick={() => confirm("Delete this whole chat? This can't be undone.") && remove.mutate()} tip="For a data request, or anything that shouldn't be kept.">Delete chat</Btn>
        </div>
      </div>
      <Panel>
        {isLoading ? (
          <SkeletonRows rows={4} />
        ) : !data?.messages.length ? (
          <Empty text="Nothing in this chat" />
        ) : (
          <div className="p-4 space-y-5">
            {data.messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end"><div className="bubble out">{m.body}</div></div>
              ) : (
                <div key={m.id} className="flex"><ConciergeReply message={m} /></div>
              ),
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}
