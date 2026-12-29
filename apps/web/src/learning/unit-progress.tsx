import { id } from "@/messages/id";
import type { SessionSummary } from "./dashboard";

/** How many sessions are done, in words and as a bar. */
export function UnitProgress({ sessions }: Readonly<{ sessions: readonly SessionSummary[] }>) {
  const done = sessions.filter(({ status }) => status === "completed").length;
  return (
    <div>
      <p id="sessions-done" className="font-semibold">
        {id.learn.sessionsDone(done, sessions.length)}
      </p>
      <progress
        aria-labelledby="sessions-done"
        value={done}
        max={sessions.length}
        className="progress-bar mt-2 block w-full max-w-56"
      />
    </div>
  );
}
