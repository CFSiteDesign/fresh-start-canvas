import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { questionCaller } from "./student-questions.server";
import { storedMessage } from "./student-questions";

export const listQuestionThreads = createServerFn({ method: "POST" }).handler(async () => {
  const { supabase, userId } = await questionCaller(getRequest());
  const { data, error } = await supabase
    .from("ambassador_question_threads")
    .select("id,title,updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw new Error("Couldn't load conversations.");
  return data;
});
export const createQuestionThread = createServerFn({ method: "POST" }).handler(async () => {
  const { supabase, userId } = await questionCaller(getRequest());
  const { data, error } = await supabase
    .from("ambassador_question_threads")
    .insert({ user_id: userId })
    .select("id")
    .single();
  if (error || !data) throw new Error("Couldn't create a conversation.");
  return data;
});
export const loadQuestionThread = createServerFn({ method: "POST" })
  .inputValidator((input: { threadId: string }) =>
    z.object({ threadId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data: input }) => {
    const { supabase, userId } = await questionCaller(getRequest());
    const thread = await supabase
      .from("ambassador_question_threads")
      .select("id,title")
      .eq("id", input.threadId)
      .eq("user_id", userId)
      .maybeSingle();
    if (thread.error || !thread.data) throw new Error("Conversation not found.");
    const messages = await supabase
      .from("ambassador_question_messages")
      .select("ui_message")
      .eq("thread_id", input.threadId)
      .order("created_at")
      .order("id");
    if (messages.error) throw new Error("Couldn't load messages.");
    return {
      ...thread.data,
      messages: messages.data.map((row) => storedMessage.parse(row.ui_message)),
    };
  });
