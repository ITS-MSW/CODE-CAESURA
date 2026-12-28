import { Suspense } from "react";
import { MissingPage } from "@/features/shell/missing-page";

export default function NotFoundPage() {
  return (
    <Suspense>
      <MissingPage />
    </Suspense>
  );
}
