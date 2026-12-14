import styles from "@/components/reading.module.css";
import { REPORT_ERROR_HREF, SUPPORT_EMAIL } from "@/lib/contact";

const RECIPIENTS = [
  { name: "Vercel", role: "Hosts the site", detail: "Like any web host, it logs each request with an IP address and browser type. Its analytics count page views without cookies and do not follow you to other sites." },
  { name: "Supabase", role: "Stores the game data", detail: "On Tonight your browser opens a connection to Supabase so scores can update while you watch. Supabase sees that connection's IP address." },
  { name: "ESPN", role: "Serves the team logos", detail: "Logo images load from ESPN's image server, so ESPN receives a request for each logo your browser shows." },
  { name: "Sentry", role: "Receives error reports", detail: "If a page fails, a report with the error, the page address and your browser type is sent to Sentry so the fault can be fixed. It carries no cookies, and FullCourt has set it not to record your IP address." },
];

export function PrivacyNotice() {
  return <section id="privacy" className="fc-panel fc-method-chapter" aria-labelledby="privacy-title">
    <h2 id="privacy-title">Privacy</h2>
    <div className={styles.chapters}>
      <section className={styles.chapter} aria-labelledby="privacy-collects">
        <div className={styles.heading}><h3 id="privacy-collects">What FullCourt records about you</h3></div>
        <p className={styles.lead}>FullCourt has no sign-in and sets no cookies. If you choose a theme, your browser saves that setting on this device.</p>
        <p className={styles.text}>Vercel counts page views.{process.env.NEXT_PUBLIC_ACTION_METRICS === "1" && " It also counts visits to the schedule from the rest guide and matchup selections."} FullCourt removes query strings and fragments from analytics URLs.</p>
      </section>
      <section className={styles.chapter} aria-labelledby="privacy-services">
        <div className={styles.heading}><h3 id="privacy-services">Services that receive a request when you visit</h3></div>
        <ul className={styles.grid2}>{RECIPIENTS.map((item) => <li key={item.name} className={styles.card}>
          <h3>{item.name}</h3>
          <p>{item.role}. {item.detail}</p>
        </li>)}</ul>
        <p className={styles.text}>FullCourt does not sell data, show ads or share anything with advertisers.</p>
      </section>
      <section className={styles.chapter} aria-labelledby="privacy-use">
        <div className={styles.heading}><h3 id="privacy-use">What the figures are for</h3></div>
        <p className={styles.text}>FullCourt publishes historical research about rest and scheduling. Its rates describe past games. They are not betting advice.</p>
        <p className={styles.text}>FullCourt is an independent project. It is not affiliated with or endorsed by the NBA or its teams. Team names and logos belong to their owners.</p>
      </section>
      <section className={styles.chapter} aria-labelledby="privacy-contact">
        <div className={styles.heading}><h3 id="privacy-contact">Contact</h3></div>
        <p className={styles.text}>Write to {SUPPORT_EMAIL} with a privacy question or a figure you think is wrong. If you write, your message and address are kept only to answer you.</p>
        <a className={styles.link} href={REPORT_ERROR_HREF}>Email FullCourt</a>
        <p className={styles.text}>Last updated December 14, 2026.</p>
      </section>
    </div>
  </section>;
}
