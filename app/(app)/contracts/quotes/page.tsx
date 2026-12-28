import { redirect } from "next/navigation";

/** The quotes list is the first view of /contracts. */
export default function QuotesPage() {
  redirect("/contracts");
}
