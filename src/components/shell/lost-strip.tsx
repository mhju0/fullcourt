/**
 * The not-found and error pages' picture: a strip of game days that runs out before the ring at
 * its right edge, where this page should have been.
 */
export function LostStrip({ note }: { note: string }) {
  return (
    <div className="fc-lost-strip">
      <svg viewBox="0 0 240 40" aria-hidden="true" focusable="false">
        <line className="s-base" x1="6" y1="24" x2="150" y2="24" />
        <line className="s-none" x1="150" y1="24" x2="234" y2="24" />
        {[30, 54, 102, 126].map((x) => (
          <circle key={x} className="s-dot" cx={x} cy="24" r="5" />
        ))}
        <circle className="s-ring" cx="222" cy="24" r="6.5" />
      </svg>
      <p>{note}</p>
    </div>
  )
}
