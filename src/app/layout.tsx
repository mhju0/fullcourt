import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import localFont from "next/font/local";
import { RouteTransitionLifecycle } from "@/lib/route-transition";
import { SiteHeader } from "@/components/shell/site-header";
import { SiteFooter } from "@/components/shell/site-footer";
import "./globals.css";
import "./shell.css";
import "./nights.css";
import { SITE_URL } from "@/lib/site-url";
import { THEME_COLORS, THEME_SCRIPT } from "@/lib/theme";

// One family for body AND headings — the Front Office direction (docs/design/
// mocks/08-front-office.html, adopted 2026-08-09) separates titles from prose by
// weight, not by face. Replaces Inter (body) + Space Grotesk (display); the base
// heading weight moves 500 → 600 in globals.css alongside this.
//
// Outfit is still bundled under src/app/fonts for the OG card: that wordmark is a
// fixed brand asset, and a logotype does not have to share the UI's display face.
// Pinned full fonts keep extended player-name glyphs and remove build-time font downloads.
const geist = localFont({
  src: "./fonts/Geist-Variable.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-geist",
  display: "swap",
});

// The data face. Replaces IBM Plex Mono with the direction's Geist Mono — same
// tabular discipline, one voice with the UI face. Weights mirror what Plex loaded
// so existing font-semibold/font-bold mono text keeps a real face behind it.
const geistMono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-geist-mono",
  display: "swap",
});

// No route count and no "completed": both aged. This named three surfaces while the site
// carried nine, because it was written before Schedule Edge, Season Report, Availability
// Cost and Referee Effect shipped. Names the subjects instead, which a new module extends
// rather than invalidates.
const SITE_DESC =
  "NBA analytics for rest, travel, and schedule density, checked against games since 1985-86. Explore shooting, playoff series, availability, and officiating with methods and limitations.";

// The browser chrome takes each theme's --bg. The theme follows the device (ADR 0017, O4); a
// theme pinned in the footer rewrites these on the client (theme-toggle.tsx).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "FullCourt · NBA Analytics",
    template: "%s · FullCourt",
  },
  description: SITE_DESC,
  openGraph: {
    type: "website",
    siteName: "FullCourt",
    url: SITE_URL,
    title: "FullCourt · NBA Analytics",
    description: SITE_DESC,
  },
  twitter: {
    card: "summary_large_image",
    title: "FullCourt · NBA Analytics",
    description: SITE_DESC,
  },
  // The other half of the install surface (app/manifest.ts): `capable` is what lets a
  // home-screen launch open standalone on iOS, which reads the meta tag and not the
  // manifest's `display`. Title matches the manifest short_name, not the full title —
  // the space under an icon fits one word.
  appleWebApp: {
    capable: true,
    title: "FullCourt",
    statusBarStyle: "default",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The head script sets data-theme before the first paint, so React must accept the attribute.
    <html
      lang="en"
      className={`${geist.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        {/* The first tab stop on every page. */}
        <a href="#main" className="fc-skip">
          Skip to content
        </a>
        <RouteTransitionLifecycle />
        <SiteHeader />

        {/* tabIndex -1 lets the skip link move focus here. At least one screen tall, so the footer
            starts below the fold and loading content cannot push it away. */}
        <main id="main" tabIndex={-1} className="fc-main">
          <div className="fc-wrap fc-main-in">{children}</div>
        </main>

        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
