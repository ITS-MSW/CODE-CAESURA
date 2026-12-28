import type { Metadata } from "next";
import { MemberDetailScreen } from "@/features/members/member-detail-screen";

export const metadata: Metadata = { title: "Member" };

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MemberDetailScreen id={decode(id)} />;
}
