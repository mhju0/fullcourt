"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";

import { LostStrip } from "@/components/shell/lost-strip";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <section className="fc-lost" aria-labelledby="error-title">
      <h1 id="error-title">This page didn&apos;t load.</h1>
      <p className="fc-sub">
        Something went wrong while drawing it. Trying again often fixes it. If it keeps happening, the data may be
        briefly unavailable.
      </p>
      <LostStrip note="The page stopped before it was drawn." />
      <div className="fc-ways">
        <button type="button" className="fc-btn" onClick={reset}>
          Try again
        </button>
        <Link className="fc-btn" href="/games">
          Tonight&apos;s games
        </Link>
      </div>
      {error.digest ? <p className="fc-detail">Reference: {error.digest}</p> : null}
    </section>
  );
}
