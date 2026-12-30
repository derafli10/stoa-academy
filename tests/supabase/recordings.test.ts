import { beforeAll, describe, expect, it } from "vitest";
import { fakeUnit, withRecordings, type FakeBundle } from "../database/fake-content";
import { anonymous, apiUrl, server, signUpLearner, uploadRecording, type Client } from "./stack";

const path = "FAKE-RECORDING-A/v1.mp3";
/** Storage checks the declared type only, so these bytes do not need to be real sound. */
const recording = new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3]);
let ana: Client;
let budi: Client;

/** A unit of its own, because the other files publish the fake unit without recordings. */
const recordedUnit = () =>
  JSON.parse(
    JSON.stringify(withRecordings(fakeUnit()))
      .replaceAll("U001", "U098")
      .replaceAll("FAKE-FORM-AUDIO", "FAKE-RECORDING")
      .replaceAll("fake-academic", "fake-recordings"),
  ) as FakeBundle;

beforeAll(async () => {
  await server.call("publish_content", { p_bundle: recordedUnit() });
  expect(await uploadRecording(path, recording)).toBe(200);
  ana = (await signUpLearner()).learner;
  budi = (await signUpLearner()).learner;
});

describe("recordings in Storage", () => {
  it("open only for a learner who started the form", async () => {
    expect((await ana.sign(path)).status).toBeGreaterThanOrEqual(400);

    const [form] = await ana.call<{ formId: number }[]>("get_assessments", {
      p_unit_code: "P1-U098",
    });
    await ana.call("start_attempt", { p_form_id: form?.formId });
    const { status, body } = await ana.sign(path);
    expect(status).toBe(200);
    const link = `${apiUrl}/storage/v1${(body as { signedURL: string }).signedURL}`;
    const file = await fetch(link);
    expect(file.headers.get("content-type")).toBe("audio/mpeg");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(recording);

    for (const client of [budi, anonymous]) {
      expect((await client.sign(path)).status).toBeGreaterThanOrEqual(400);
    }
  });

  it("have no public address", async () => {
    const { status } = await fetch(`${apiUrl}/storage/v1/object/public/listening/${path}`);
    expect(status).toBeGreaterThanOrEqual(400);
  });
});
