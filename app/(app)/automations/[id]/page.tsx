import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkflowScreen } from "@/features/automations/workflow-screen";

export const metadata: Metadata = { title: "Workflow" };

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

// The run replayed comes from the query string, which is only known in the browser.
export default async function WorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <WorkflowScreen id={decode(id)} />
    </Suspense>
  );
}
