import { createFileRoute } from "@tanstack/react-router";
import { StudentQuestions } from "@/components/portal/StudentQuestions";
import { questionHead } from "@/lib/student-questions";
export const Route = createFileRoute("/portal/questions/")({
  head: () => questionHead("Student Replies | Mad Monkey Ambassadors"),
  component: () => <StudentQuestions />,
});
