export type SaveState = "saved" | "saving" | "failed";

/**
 * Sends answers one at a time and keeps the newest answer per question. A failed answer stays
 * in the queue, so the next flush sends it again.
 */
export function createSaveQueue(
  save: (item: number, response: string) => Promise<void>,
  onState: (state: SaveState) => void,
) {
  const unsaved = new Map<number, string>();
  let running: Promise<void> | null = null;

  async function sendAll() {
    onState("saving");
    try {
      for (let next = first(); next; next = first()) {
        const [item, response] = next;
        await save(item, response);
        // A newer answer may have arrived while this one was being sent.
        if (unsaved.get(item) === response) unsaved.delete(item);
      }
      onState("saved");
    } catch (error) {
      onState("failed");
      throw error;
    } finally {
      running = null;
    }
  }
  const first = () => unsaved.entries().next().value;

  return {
    add(item: number, response: string) {
      unsaved.set(item, response);
    },
    /** Resolves when every answer is saved, and rejects when one cannot be saved. */
    async flush(): Promise<void> {
      if (unsaved.size === 0 && !running) return;
      running ??= sendAll();
      return running;
    },
  };
}
