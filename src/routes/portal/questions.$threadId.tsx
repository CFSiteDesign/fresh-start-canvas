import { createFileRoute } from "@tanstack/react-router";
import { StudentQuestions } from "@/components/portal/StudentQuestions";
import { questionHead } from "@/lib/student-questions";
export const Route = createFileRoute("/portal/questions/$threadId")({
  head: () => questionHead("Student Conversation | Mad Monkey Ambassadors"),
  component: Page,
});
function Page() {
  const { threadId } = Route.useParams();
  return <StudentQuestions threadId={threadId} />;
}
