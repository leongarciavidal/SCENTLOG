"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * A <details> dropdown that closes itself like a menu should: after choosing
 * an item, when the page changes, on a click outside and on Escape. Without
 * JavaScript it still works as a plain <details>.
 */
export function DropdownDetails({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  // Close whenever the route changes.
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const details = ref.current;
    if (!details) return;

    const close = () => {
      details.open = false;
    };
    const onPointerDown = (event: PointerEvent) => {
      if (details.open && !details.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && details.open) {
        close();
        details.querySelector("summary")?.focus();
      }
    };
    // Choosing a link inside closes the menu, even when it points to the
    // page already open (where the pathname does not change).
    const onClick = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest("a")) close();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    details.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      details.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <details ref={ref} className={className}>
      {children}
    </details>
  );
}
