const focus =
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand";
const button =
  "relative inline-flex min-h-12 cursor-pointer items-center justify-center rounded-lg px-5 py-2 text-center font-semibold " +
  `transition-colors ${focus} ` +
  "disabled:cursor-not-allowed disabled:opacity-60";

export const primaryButton = `${button} bg-brand text-white hover:bg-brand-deep`;
export const dangerButton = `${button} bg-miss text-white hover:bg-miss/90`;
export const secondaryButton = `${button} border border-brand text-brand hover:bg-sage`;
/** The next step on the way through a unit. At most one on a screen. */
export const nextButton = `${button} bg-sun px-6 text-ink hover:bg-sun-deep`;
/** A link or button that stands on its own, tall enough to tap. */
export const textButton =
  "relative inline-flex min-h-11 min-w-11 cursor-pointer items-center rounded text-brand underline underline-offset-4 " +
  `hover:text-brand-deep ${focus}`;
/** A link inside a sentence. */
export const textLink = `rounded-sm text-brand underline underline-offset-4 hover:text-brand-deep ${focus}`;
export const field =
  "w-full rounded-lg border border-edge bg-white px-4 py-3 text-lg " +
  "focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-brand";

export const pageTitle = "text-3xl leading-tight font-bold outline-none sm:text-4xl";
/** The title of one step in a session, a test or a review. */
export const stepTitle = "text-2xl leading-snug font-bold outline-none";
export const sectionTitle = "text-xl font-bold";
/** One column of text and controls, narrow enough to read. */
export const column = "mx-auto w-full max-w-2xl";
export const panel = "rounded-2xl bg-sage p-5 sm:p-8";
/** A row in a list that opens a page. */
export const row = `relative flex flex-wrap items-baseline gap-x-4 gap-y-1 py-4 hover:bg-sage ${focus}`;
export const notice = "rounded-lg border border-line bg-white p-4";
