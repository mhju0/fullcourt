"use client"

import { useState } from "react"
import Image from "next/image"
import { readableTextOn } from "@/lib/nba-team-colors"
import { getTeamBranding, teamLogoUrl } from "@/lib/team-history"

export function TeamLogo({
  abbreviation,
  season,
  fallback,
  size = 24,
  color,
}: {
  abbreviation: string
  season?: string
  fallback?: { name: string; city: string }
  size?: number
  color?: string
}) {
  const [error, setError] = useState(false)

  const logoUrl =
    season !== undefined
      ? getTeamBranding(abbreviation, season, fallback).logoUrl
      : teamLogoUrl(abbreviation)

  if (error) {
    // Team-colored fallback chip (broadcast identity when the logo host is unreachable
    // or has no asset for this abbreviation — several defunct-team slugs 404).
    return (
      <div
        className="mono flex shrink-0 items-center justify-center text-[10px] font-bold"
        style={{
          width: size,
          height: size,
          borderRadius: "var(--term-radius-sm)",
          background: color ?? "var(--term-surface-2)",
          color: color ? readableTextOn(color) : "var(--term-text)",
          boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.12)",
        }}
      >
        {abbreviation}
      </div>
    )
  }

  return (
    <Image
      src={logoUrl}
      alt={`${abbreviation} logo`}
      width={size}
      height={size}
      unoptimized
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
      onError={() => setError(true)}
    />
  )
}
