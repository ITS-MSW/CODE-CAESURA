"use client";

import type * as React from "react";
import { Button } from "@/components/base/button";
import { Spinner } from "@/components/base/spinner";
import type { Resource } from "@/lib/use-resource";

/** Loading and error states for a screen fed by a feature service. */
export function ScreenState<T>({ resource, children }: { resource: Resource<T> & { reload: () => void }; children: (data: T) => React.ReactNode }) {
  if (resource.status === "loading") {
    return (
      <div aria-busy className="grid h-full min-h-80 place-items-center">
        <Spinner />
      </div>
    );
  }
  if (resource.status === "error") {
    return (
      <div className="grid h-full min-h-80 place-items-center">
        <div className="flex flex-col items-center gap-3 text-sm">
          <p className="text-muted-foreground">{resource.error.message}</p>
          <Button onClick={resource.reload} size="sm" variant="outline">
            Try again
          </Button>
        </div>
      </div>
    );
  }
  return children(resource.data);
}
