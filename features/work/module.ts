import { ListChecksIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const workModule: AppModule = {
  group: "Work",
  href: "/work",
  icon: ListChecksIcon,
  id: "work",
  key: "w",
  keywords: ["tasks", "to-do", "todo", "notes", "meetings", "calendar", "week", "team", "documents", "docs", "files", "floor plans", "house rules", "onboarding", "media", "timeline", "projects", "fit-out", "gantt", "milestones", "schedule", "boards", "whiteboard", "brainstorm", "sticky notes"],
  label: "Work",
  shortcuts: [
    { keys: ["1"], label: "Tasks" },
    { keys: ["2"], label: "Notes" },
    { keys: ["3"], label: "Meetings" },
    { keys: ["4"], label: "Documents" },
    { keys: ["5"], label: "Timeline" },
    { keys: ["6"], label: "Boards" },
    { keys: ["N"], label: "New task, note, meeting or document" },
    { keys: ["J", "K"], label: "Next or previous" },
    { keys: ["↵"], label: "Open" },
    { keys: ["X"], label: "Task done" },
    { keys: ["S"], label: "Snooze a task to tomorrow" },
    { keys: ["[", "]"], label: "Move a task, or the previous or next week" },
    { keys: ["T"], label: "This week, or today on the timeline" },
    { keys: ["1–3"], label: "Zoom, in the timeline" },
    { keys: ["C"], label: "Critical path, in the timeline" },
    { keys: ["P"], label: "Pin a note" },
    { keys: ["M"], label: "My tasks" },
    { keys: ["V"], label: "Switch layout" },
    { keys: ["/"], label: "Search" },
    { keys: ["F"], label: "Files, in Documents" },
  ],
};
