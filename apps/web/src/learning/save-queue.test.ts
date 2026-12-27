import { describe, expect, it, vi } from "vitest";
import { createSaveQueue } from "./save-queue";

/** A save that waits until the test lets it finish. */
function slowSave() {
  const calls: { item: number; response: string; finish: () => void; fail: () => void }[] = [];
  const save = (item: number, response: string) =>
    new Promise<void>((resolve, reject) => {
      calls.push({ item, response, finish: resolve, fail: () => reject(new Error("offline")) });
    });
  return { calls, save };
}
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe("createSaveQueue", () => {
  it("saves one answer at a time and keeps only the newest per question", async () => {
    const { calls, save } = slowSave();
    const queue = createSaveQueue(save, () => {});
    queue.add(1, "a");
    const flushed = queue.flush();
    queue.add(1, "b");
    queue.add(1, "c");
    void queue.flush();
    await settle();
    expect(calls).toHaveLength(1);
    calls[0]?.finish();
    await settle();
    expect(calls.map(({ response }) => response)).toEqual(["a", "c"]);
    calls[1]?.finish();
    await flushed;
  });

  it("keeps a failed answer and sends it again with the next flush", async () => {
    const { calls, save } = slowSave();
    const states: string[] = [];
    const queue = createSaveQueue(save, (state) => states.push(state));
    queue.add(1, "a");
    const first = queue.flush();
    calls[0]?.fail();
    await expect(first).rejects.toThrow("offline");
    const second = queue.flush();
    expect(calls[1]).toMatchObject({ item: 1, response: "a" });
    calls[1]?.finish();
    await second;
    expect(states).toEqual(["saving", "failed", "saving", "saved"]);
  });

  it("does nothing without unsaved answers", async () => {
    const save = vi.fn(async () => {});
    await createSaveQueue(save, () => {}).flush();
    expect(save).not.toHaveBeenCalled();
  });
});
