type Part = "not_started" | "in_progress" | "completed" | "locked";
type Props = Readonly<{
  /** One column for each session. */
  sessions: readonly Part[];
  /** One block of the beam for each test. */
  tests: readonly Part[];
  className?: string;
}>;

const fill: Record<Part, string> = {
  not_started: "fill-white stroke-edge",
  locked: "fill-white stroke-edge",
  in_progress: "fill-sage-deep stroke-brand",
  completed: "fill-brand stroke-brand",
};

/**
 * The unit as a small stoa that is built while learning: sessions are the columns, tests lie on
 * top. Decoration only, so always write the same progress as text next to it.
 */
export function Stoa({ sessions, tests, className = "" }: Props) {
  const inner = 184;
  const step = inner / Math.max(sessions.length, 1);
  const width = Math.min(18, step * 0.6);
  const block = 200 / Math.max(tests.length, 1);
  return (
    <svg aria-hidden="true" viewBox="0 0 224 132" strokeWidth="1.5" className={className}>
      <path d="M12 24 112 5l100 19z" className="fill-none stroke-edge" strokeLinejoin="round" />
      {tests.length === 0 ? (
        <rect x="12" y="28" width="200" height="13" className={fill.not_started} />
      ) : (
        tests.map((test, index) => (
          <rect
            key={index}
            x={12 + index * block}
            y="28"
            width={block}
            height="13"
            className={fill[test]}
          />
        ))
      )}
      {sessions.map((session, index) => {
        const x = 20 + step * (index + 0.5);
        return (
          <g key={index} className={fill[session]}>
            <rect x={x - width / 2} y="50" width={width} height="54" />
            <rect x={x - width / 2 - 4} y="45" width={width + 8} height="5" />
            <rect x={x - width / 2 - 4} y="104" width={width + 8} height="5" />
          </g>
        );
      })}
      <path d="M8 113h208v6H8zM2 121h220v6H2z" className="fill-sage-deep stroke-none" />
    </svg>
  );
}
