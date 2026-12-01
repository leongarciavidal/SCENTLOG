import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

/** Centres content and applies the site-wide horizontal gutters. */
export function Container({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn("mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8", className)}
      {...props}
    />
  );
}
