import { describe, expect, it } from "vitest";
import { feedbackAccess } from "./access";

const local = {
  WRITING_FEEDBACK: "development",
  OPENROUTER_API_KEY: "fake-key",
  SUPABASE_URL: "http://127.0.0.1:54321",
};
const hosted = "https://example.supabase.co";

describe("feedbackAccess", () => {
  it("is off without the setting, with an unknown setting, and without a key", () => {
    const off = { sample: false, learners: false };
    expect(feedbackAccess({})).toEqual(off);
    expect(feedbackAccess({ ...local, WRITING_FEEDBACK: undefined })).toEqual(off);
    expect(feedbackAccess({ ...local, WRITING_FEEDBACK: "production" })).toEqual(off);
    expect(feedbackAccess({ ...local, OPENROUTER_API_KEY: "" })).toEqual(off);
  });

  it("opens both places in development with a database on this computer", () => {
    expect(feedbackAccess(local)).toEqual({ sample: true, learners: true });
    expect(feedbackAccess({ ...local, SUPABASE_URL: "http://localhost:1" }).learners).toBe(true);
  });

  it.each([hosted, "http://localhost.example.com", "http://192.168.1.5:54321", "nonsense", undefined])(
    "never opens learner pages with the database %s",
    (SUPABASE_URL) => {
      expect(feedbackAccess({ ...local, SUPABASE_URL })).toEqual({ sample: true, learners: false });
    },
  );

  it("opens only the sample in a demo", () => {
    expect(feedbackAccess({ ...local, WRITING_FEEDBACK: "demo" })).toEqual({
      sample: true,
      learners: false,
    });
  });

  it.each(["development", "demo"])("stays off on the live site with %s", (WRITING_FEEDBACK) => {
    expect(feedbackAccess({ ...local, WRITING_FEEDBACK, VERCEL_ENV: "production" })).toEqual({
      sample: false,
      learners: false,
    });
  });
});
