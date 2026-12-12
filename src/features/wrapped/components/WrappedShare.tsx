"use client";

import { useEffect, useState } from "react";

import { buttonClasses } from "@/components/ui/Button";

type Labels = {
  preview: string;
  download: string;
  share: string;
  shareText: string;
  preparing: string;
  failed: string;
};

/**
 * The closing card: a preview of the share image, a download link and, where
 * the browser can share files, a share button. Nothing leaves the device until
 * the person taps one of them; the image itself is private (it needs their
 * session) and is never stored or published by SCENTLOG.
 */
export function WrappedShare({
  year,
  locale,
  labels,
}: {
  year: number;
  locale: string;
  labels: Labels;
}) {
  const src = `/api/wrapped/${year}/image?locale=${locale}`;
  const filename = `scentlog-wrapped-${year}.png`;
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  // Known only in the browser: decided after mount so server and client agree.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    let supported = false;
    try {
      supported =
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [new File([], filename, { type: "image/png" })] });
    } catch {
      supported = false;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time capability check
    setCanShare(supported);
  }, [filename]);

  async function share() {
    setState("busy");
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(String(response.status));
      const file = new File([await response.blob()], filename, { type: "image/png" });
      await navigator.share({ files: [file], text: labels.shareText });
      setState("idle");
    } catch (error) {
      // Closing the share sheet is not a failure.
      setState(error instanceof DOMException && error.name === "AbortError" ? "idle" : "failed");
    }
  }

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-8">
      {/* eslint-disable-next-line @next/next/no-img-element -- private, per-user PNG */}
      <img
        src={src}
        alt={labels.preview}
        width={1080}
        height={1350}
        loading="lazy"
        className="h-auto w-full max-w-xs rounded-md border border-line shadow-lg"
      />
      <div className="flex flex-col items-start gap-3">
        <a href={src} download={filename} className={buttonClasses("primary")}>
          {labels.download}
        </a>
        {canShare ? (
          <button
            type="button"
            onClick={share}
            disabled={state === "busy"}
            className={buttonClasses("secondary")}
          >
            {state === "busy" ? labels.preparing : labels.share}
          </button>
        ) : null}
        <p role="status" className="text-sm text-danger">
          {state === "failed" ? labels.failed : ""}
        </p>
      </div>
    </div>
  );
}
