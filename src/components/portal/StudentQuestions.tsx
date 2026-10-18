import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useServerFn } from "@tanstack/react-start";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Plus } from "lucide-react";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { Headline, toast } from "@/components/desk/kit";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  createQuestionThread,
  listQuestionThreads,
  loadQuestionThread,
} from "@/lib/student-questions.functions";
import { messageText } from "@/lib/student-questions";

export function StudentQuestions({ threadId }: { threadId?: string }) {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const list = useServerFn(listQuestionThreads);
  const load = useServerFn(loadQuestionThread);
  const create = useServerFn(createQuestionThread);
  const [creating, setCreating] = useState(false);
  const threads = useQuery({
    queryKey: ["student-questions", session?.user.id],
    enabled: !!session,
    queryFn: () => list(),
  });
  const conversation = useQuery({
    queryKey: ["student-question", session?.user.id, threadId],
    enabled: !!session && !!threadId,
    queryFn: () => {
      if (!threadId) throw new Error("Conversation required.");
      return load({ data: { threadId } });
    },
  });
  async function newConversation() {
    if (creating) return;
    setCreating(true);
    try {
      const thread = await create();
      await cache.invalidateQueries({ queryKey: ["student-questions"] });
      await navigate({ to: "/portal/questions/$threadId", params: { threadId: thread.id } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't create a conversation.");
    } finally {
      setCreating(false);
    }
  }
  if (loading) return <p className="text-secondary">Loading…</p>;
  return (
    <div className="space-y-5">
      <Headline title="Student replies" sub="Trips & giveaways" />
      <div className="grid min-w-0 gap-6 md:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="min-w-0 border-b border-line pb-4 md:border-b-0 md:border-r md:pr-5">
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={newConversation}
            disabled={creating || threads.isError}
          >
            <Plus className="size-4" />
            New conversation
          </Button>
          {threads.isLoading && <p className="mt-4 text-sm text-muted">Loading conversations…</p>}
          {threads.error && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {threads.error.message}
            </p>
          )}
          <nav
            aria-label="Student conversations"
            className="mt-3 max-h-48 overflow-y-auto md:max-h-[600px]"
          >
            {threads.data?.map((thread) => (
              <Link
                key={thread.id}
                to="/portal/questions/$threadId"
                params={{ threadId: thread.id }}
                className={`block truncate rounded-md px-3 py-3 text-sm ${thread.id === threadId ? "bg-surface-3 text-ink" : "text-secondary hover:bg-surface-2"}`}
              >
                {thread.title}
              </Link>
            ))}
          </nav>
        </aside>
        {threadId ? (
          conversation.isError ? (
            <p role="alert" className="text-danger">
              {conversation.error.message}
            </p>
          ) : conversation.data ? (
            <QuestionConversation
              key={threadId}
              threadId={threadId}
              initialMessages={conversation.data.messages}
            />
          ) : (
            <p className="text-secondary">Loading messages…</p>
          )
        ) : (
          <div className="flex min-h-80 flex-col items-center justify-center gap-4 text-center">
            <img
              src="/brand/mad-monkey-mark.png"
              width={70}
              height={56}
              alt="Mad Monkey"
              className="object-contain"
            />
            <h2 className="text-lg font-medium">A student’s next adventure</h2>
            <Button onClick={newConversation} disabled={creating || threads.isError}>
              <Plus className="mr-2 size-4" />
              New conversation
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function QuestionConversation({
  threadId,
  initialMessages,
}: {
  threadId: string;
  initialMessages: UIMessage[];
}) {
  const cache = useQueryClient();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [input, setInput] = useState("");
  const [transport] = useState(
    () =>
      new DefaultChatTransport<UIMessage>({
        api: "/api/student-questions",
        headers: async () => {
          const { data } = await supabase.auth.getSession();
          if (!data.session) throw new Error("Sign in first.");
          return { Authorization: `Bearer ${data.session.access_token}` };
        },
        prepareSendMessagesRequest: ({ messages }) => ({
          body: {
            threadId,
            text: messageText(messages.at(-1) ?? { id: "", role: "user", parts: [] }),
          },
        }),
      }),
  );
  const { messages, sendMessage, status, error, stop } = useChat({
    id: threadId,
    messages: initialMessages,
    transport,
    onFinish: () => {
      void cache.invalidateQueries({ queryKey: ["student-questions"] });
      void cache.invalidateQueries({ queryKey: ["student-question"] });
    },
  });
  const busy = status === "submitted" || status === "streaming";
  useEffect(() => {
    if (!busy) textarea.current?.focus();
  }, [busy, threadId]);
  return (
    <section className="flex min-w-0 flex-col">
      <Conversation className="h-[480px] min-h-80 flex-none rounded-md border border-line bg-surface">
        <ConversationContent className="gap-6 p-5">
          {!messages.length && (
            <ConversationEmptyState
              title="Student question"
              description=""
              icon={
                <img src="/brand/mad-monkey-mark.png" width={50} height={40} alt="Mad Monkey" />
              }
            />
          )}
          {messages.map((message) => (
            <Message from={message.role} key={message.id} className="max-w-full">
              <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground break-words">
                {message.parts.map((part, index) =>
                  part.type === "text" ? (
                    message.role === "assistant" ? (
                      <MessageResponse key={index}>{part.text}</MessageResponse>
                    ) : (
                      <p key={index} className="whitespace-pre-wrap">
                        {part.text}
                      </p>
                    )
                  ) : null,
                )}
              </MessageContent>
              {message.role === "assistant" && messageText(message) && (
                <Button
                  aria-label="Copy reply"
                  title="Copy reply"
                  size="icon-sm"
                  variant="ghost"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        messageText(message).replace(/\*\*(.*?)\*\*/g, "$1"),
                      );
                      toast.success("Reply copied");
                    } catch {
                      toast.error("Couldn't copy the reply.");
                    }
                  }}
                >
                  <Copy className="size-3.5" />
                </Button>
              )}
            </Message>
          ))}
          {status === "submitted" && <Shimmer>Drafting reply…</Shimmer>}
        </ConversationContent>
        <ConversationScrollButton aria-label="Scroll to latest message" />
      </Conversation>
      {error && (
        <p role="alert" className="my-3 text-sm text-danger">
          {error.message}
        </p>
      )}
      <div className="mt-3">
        <PromptInput
          onSubmit={async () => {
            const text = input.trim();
            if (!text || busy) return;
            setInput("");
            textarea.current?.focus();
            await sendMessage({ text });
          }}
          className="bg-surface"
        >
          <PromptInputTextarea
            ref={textarea}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Paste the student’s trip or giveaway question…"
            aria-label="Student question"
            maxLength={12000}
            className="min-h-24 text-base"
          />
          <PromptInputFooter className="justify-end">
            <PromptInputSubmit
              status={status}
              disabled={!busy && !input.trim()}
              onStop={() => {
                void stop();
              }}
              title={busy ? "Stop drafting" : "Draft reply"}
              className="size-8 shrink-0"
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </section>
  );
}
