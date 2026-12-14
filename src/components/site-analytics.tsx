"use client"

import { Analytics } from "@vercel/analytics/next"

export function SiteAnalytics() {
  return <Analytics beforeSend={event => {
    const url = new URL(event.url)
    url.search = ""
    url.hash = ""
    if (event.type === "event" && url.pathname !== "/nba-rest") url.pathname = "/"
    return { ...event, url: url.href }
  }} />
}
