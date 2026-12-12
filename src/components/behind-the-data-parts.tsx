import { keepTogether } from "@/components/ui/keep-together";

export function Section({
  label,
  title,
  disclosure = false,
  descriptor,
  children,
}: {
  label: string;
  title?: string;
  disclosure?: boolean;
  descriptor?: string;
  children: React.ReactNode;
}) {
  const heading = <><h2>{title ?? label}</h2>{descriptor && <span className="reference-descriptor">{descriptor}</span>}</>;
  return <section id={sectionId(label)} className="fc-panel reference-section" style={{ scrollMarginTop: 80 }}>
    {disclosure ? <details><summary>{heading}</summary><div className="reference-section-body">{children}</div></details>
      : <><header>{heading}</header><div className="reference-section-body">{children}</div></>}
  </section>;
}

export function sectionId(label: string) {
  // Labels remain stable URL anchors when the visible title changes.
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function Prose({ children }: { children: React.ReactNode }) {
  return (
    <p className="fc-prose">
      {keepTogether(children)}
    </p>
  );
}

/** A group heading inside a section, set as a label so it never competes with the h2. */
export function Subhead({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="reference-subhead">
      {children}
    </h3>
  );
}

/** One named term: a short explanation, then its formula directly under it. */
export function Term({
  name,
  formula,
  children,
}: {
  name: string;
  formula?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Prose>
        <strong>{name}.</strong> {children}
      </Prose>
      {formula && <Formula>{formula}</Formula>}
    </div>
  );
}

/** Secondary register — caveats, limits, and anything qualifying the claim above it. */
export function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="reference-note">
      {keepTogether(children)}
    </p>
  );
}

/** Monospace block — the actual arithmetic, not a paraphrase of it. */
export function Formula({ children }: { children: React.ReactNode }) {
  return (
    <pre
      // Focusable for the same reason the table scroll wrapper is (see data-table.tsx): a
      // formula wider than a phone scrolls sideways, and without a tab stop the right-hand half
      // of the arithmetic is unreachable from a keyboard. Eight of the nine method pages tripped
      // axe's `scrollable-region-focusable` on this one element at 390px (audit, 2026-09-01).
      tabIndex={0}
      className="reference-formula mono overflow-x-auto"
    >
      {children}
    </pre>
  );
}

/** Dashed list for limits — what a model cannot see, stated plainly. */
export function LimitList({ items }: { items: readonly string[] }) {
  return (
    <ul className="reference-limits flex flex-col gap-2">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <span className="mono" style={{ color: "var(--ink-2)", flexShrink: 0 }}>
            —
          </span>
          <span>{keepTogether(item)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Term/value pairs — the "every value" part of the brief, in a scannable grid. */
export function ValueGrid({
  values,
}: {
  values: readonly { label: string; value: string; sub?: string }[];
}) {
  return (
    <dl className="reference-values">
      {values.map(({ label, value, sub }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd><strong>{value}</strong>{sub && <span>{sub}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
