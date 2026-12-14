"use client";

import { track } from "@vercel/analytics";
import Link from "next/link";
import type { ComponentProps } from "react";

export function GuideLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} onClick={() => {
    window.dispatchEvent(new CustomEvent("product-action", { detail: "rest_guide_to_schedule" }));
    if (process.env.NEXT_PUBLIC_ACTION_METRICS === "1" && window.va) {
      track("rest_guide_to_schedule");
    }
  }} />;
}
