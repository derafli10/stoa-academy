const button =
  "inline-flex min-h-12 cursor-pointer items-center justify-center rounded-lg px-5 py-2 text-center font-semibold " +
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand " +
  "disabled:cursor-not-allowed disabled:opacity-60";

export const primaryButton = `${button} bg-brand text-white hover:bg-brand/90`;
export const dangerButton = `${button} bg-miss text-white hover:bg-miss/90`;
export const secondaryButton = `${button} border border-brand text-brand hover:bg-brand/5`;
export const textButton =
  "cursor-pointer rounded py-2 text-brand underline underline-offset-4 " +
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand";
export const textLink = "text-brand underline underline-offset-4";
export const field =
  "w-full rounded-lg border border-muted bg-white px-4 py-3 text-lg " +
  "focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-brand";
