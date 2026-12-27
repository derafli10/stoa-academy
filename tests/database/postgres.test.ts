import { describe, expect, it } from "vitest";
import { assertLocal } from "./postgres";

describe("database tests", () => {
  it.each(["postgresql://postgres:x@127.0.0.1:54322/postgres", "postgresql://localhost/postgres"])(
    "may use %s",
    (url) => {
      expect(() => assertLocal(url)).not.toThrow();
    },
  );

  it.each([
    "postgresql://postgres:x@db.example.supabase.co:5432/postgres",
    "postgresql://127.0.0.1:x@db.example.com/postgres",
    "postgresql://postgres:x@127.0.0.1.example.com/postgres",
  ])("refuse the remote database %s", (url) => {
    expect(() => assertLocal(url)).toThrow("Refusing to run tests against a remote host");
  });
});
