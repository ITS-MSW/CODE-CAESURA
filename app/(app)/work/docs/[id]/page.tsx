import type { Metadata } from "next";
import { DocScreen } from "@/features/work/doc-screen";

export const metadata: Metadata = { title: "Document" };

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

export default async function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DocScreen id={decode(id)} />;
}
