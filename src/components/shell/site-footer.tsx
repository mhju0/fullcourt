import { ThemeToggle } from "@/components/shell/theme-toggle"
import { TransitionLink } from "@/components/transition-link"
import { REPORT_ERROR_HREF } from "@/lib/contact"
import { FOOTER_LINKS } from "@/lib/shell-nav"

/** The footer on every page: the reference pages, the theme switch and the non-affiliation notice. */
export function SiteFooter() {
  return (
    <footer className="fc-footer">
      <div className="fc-wrap">
        <nav className="fc-frow" aria-label="More pages">
          {FOOTER_LINKS.map((link) => (
            <TransitionLink key={link.href} href={link.href}>
              {link.label}
            </TransitionLink>
          ))}
          <a href="https://github.com/mhju0/fullcourt">Source</a>
          <a href={REPORT_ERROR_HREF}>Report an error</a>
        </nav>
        <div className="fc-frow">
          <ThemeToggle />
        </div>
        <p className="fc-notice">
          FullCourt is an independent project. It is not affiliated with or endorsed by the NBA or its teams. Team
          names and logos belong to their owners. Vercel Analytics counts visits, guide clicks and matchup selections.
        </p>
      </div>
    </footer>
  )
}
