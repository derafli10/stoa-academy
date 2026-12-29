const paths = {
  alert: "M12 8v5m0 3.5v.01M12 3l9.5 17h-19z",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  book: "M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zm0 0V20",
  check: "m5 12.5 4.5 4.5L19 7.5",
  chevron: "m7 10 5 5 5-5",
  clock: "M12 7.5V12l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  close: "m6.5 6.5 11 11m0-11-11 11",
  headphones: "M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5.5A1.5 1.5 0 0 1 4 18.5zm16 0h-3v6h1.5a1.5 1.5 0 0 0 1.5-1.5z",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z",
  open: "M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z",
  repeat: "M4 11a7.5 7.5 0 0 1 13-4l2.5 2.5M20 5v4.5h-4.5M20 13a7.5 7.5 0 0 1-13 4l-2.5-2.5M4 19v-4.5h4.5",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.8-3.7 3.7-5.5 7.5-5.5s6.7 1.8 7.5 5.5",
} as const;
export type IconName = keyof typeof paths;

/** Decoration only: the text next to it says the same. */
export function Icon({ name, className = "size-5" }: Readonly<{ name: IconName; className?: string }>) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
