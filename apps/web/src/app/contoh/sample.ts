import { sampleUnit } from "@/learning/sample-lessons";

export const sampleHref = "/contoh/sesi";

/** Only what the lists need, so the lesson content is not sent with them. */
export const sampleSessions = sampleUnit.sessions.map(
  ({ sessionKey, number, title, focus, minutes }) => ({
    sessionKey,
    number,
    title,
    focus,
    minutes,
  }),
);
