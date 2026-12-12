import { Children, isValidElement, type ReactNode } from "react";
import Link from "next/link";
import { BEHIND_THE_DATA_SECTIONS, RELATED_SURFACE_LABELS } from "@/lib/behind-the-data-sections";
import { ReferenceDetails } from "@/components/reference-details";
import { sectionId } from "@/components/behind-the-data-parts";
import { RefereeArchive } from "@/components/methods/referee-archive";
import "./reference.css";

const LIMITS: Record<string, string> = {
  "rest-advantage": "Rested and tired teams also differ in home court and team strength. These win rates do not isolate rest, and they do not predict a single game.",
  "schedule-edge": "Estimated wins use historical rates. They cannot tell us how many games a team won because of its schedule.",
  playoffs: "Previous series length can reflect team strength as well as rest. The results do not separate the two.",
  "player-shooting": "A positive split means better shooting with more rest. Opponents, shot choice and why games were missed can also move it.",
  "shot-value": "Two shots from the same cell in the same season get the same estimate, even if one was wide open and the other contested.",
  availability: "The same player can appear in several absence groups. Adding those estimates together would count some absences twice.",
  officiating: "These are the NBA's own reviews of selected close-game endings. They cannot measure whole-game accuracy or say which official erred.",
  referees: "Archived research on how often fouls were called in each official's games. It cannot say who made a call or whether it was right.",
  "time-zones": "The test cannot rule out a biological effect or confirm the size of the model’s eastward and westward adjustments.",
  "data-and-limits": "Coverage differs by field and season. A missing input is not evidence that no overtime, travel or other event happened.",
};

export function BehindTheDataShell({ title, description, topic, children }: {
  eyebrow: string;
  title: string;
  description: ReactNode;
  topic: string;
  children: ReactNode;
}) {
  const current = BEHIND_THE_DATA_SECTIONS.find((item) => item.href === `/behind-the-data/${topic}`);
  const contents = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ label?: string; title?: string }>(child)) return [];
    if (child.type === RefereeArchive) return [{ id: "archive", title: "Referee research archive" }];
    if (!child.props.label) return [];
    return [{ id: sectionId(child.props.label), title: child.props.title ?? child.props.label }];
  });
  return <article className="fc-night fc-method reference-page">
    <div className="fc-lede">
      <p className="fc-kicker">Behind the data · Methodology</p>
      <h1>{title}</h1>
      <p className="fc-sub">{description}</p>
    </div>
    <p className="fc-caveat"><strong>Keep in mind</strong> {LIMITS[topic]}</p>
    <div className="reference-navigation flex flex-wrap items-center justify-between gap-4">
      <Link className="reference-button" href="/behind-the-data">How it’s measured</Link>
      <details className="reference-topics">
        <summary>Change topic: {current?.title ?? title}</summary>
        <nav aria-label="Reference sections">
          {BEHIND_THE_DATA_SECTIONS.filter((item) => item.href !== "/behind-the-data").map((item) => <Link key={item.href} href={item.href} aria-current={current?.href === item.href ? "page" : undefined}>{item.title}</Link>)}
        </nav>
      </details>
    </div>
    <div className="fc-reading-layout">
    <details className="reference-contents">
      <summary>On this page</summary>
      <nav aria-label="On this page">{contents.map((item) => <a key={item.id} href={`/behind-the-data/${topic}#${item.id}`}>{item.title}</a>)}</nav>
      <ReferenceDetails scope={topic} />
    </details>
    <div id="reference-body" className="fc-method-body">{children}</div>
    </div>
    <nav className="reference-related" aria-label="Related pages">
      {current?.surfaceHrefs.map((href) => <Link key={href} href={href}>{RELATED_SURFACE_LABELS[href]} →</Link>)}
      {topic !== "data-and-limits" && <Link href="/behind-the-data/data-and-limits">Data sources and coverage</Link>}
    </nav>
  </article>;
}
