CREATE TABLE public.ambassador_question_threads (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 title text NOT NULL DEFAULT 'New student question',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ambassador_question_threads TO authenticated;
GRANT ALL ON public.ambassador_question_threads TO service_role;
ALTER TABLE public.ambassador_question_threads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Ambassadors own question threads" ON public.ambassador_question_threads FOR ALL TO authenticated USING (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.advisors a WHERE a.user_id = auth.uid() AND a.university_id IS NOT NULL)) WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.advisors a WHERE a.user_id = auth.uid() AND a.university_id IS NOT NULL));
CREATE TABLE public.ambassador_question_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 thread_id uuid NOT NULL REFERENCES public.ambassador_question_threads(id) ON DELETE CASCADE,
 ui_message jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.ambassador_question_messages TO authenticated;
GRANT ALL ON public.ambassador_question_messages TO service_role;
ALTER TABLE public.ambassador_question_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Ambassadors read own question messages" ON public.ambassador_question_messages FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.ambassador_question_threads t WHERE t.id = thread_id AND t.user_id = auth.uid()));
CREATE POLICY "Ambassadors save own question messages" ON public.ambassador_question_messages FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.ambassador_question_threads t WHERE t.id = thread_id AND t.user_id = auth.uid()));
CREATE INDEX ambassador_question_messages_thread_idx ON public.ambassador_question_messages(thread_id, created_at);
ALTER TABLE public.ambassador_question_threads ADD COLUMN generation_id uuid;
ALTER TABLE public.ambassador_question_threads ADD COLUMN generation_started_at timestamptz;
