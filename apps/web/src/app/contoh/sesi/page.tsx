import type { Metadata } from "next";
import { sampleUnit } from "@/learning/sample-lessons";
import { SampleUnit } from "@/learning/sample-views";
import { id } from "@/messages/id";
import { sampleHref, sampleSessions } from "../sample";

const { title, summary } = sampleUnit;
export const metadata: Metadata = { title: `${title} | ${id.meta.title}` };

export default function SampleUnitPage() {
  return (
    <SampleUnit title={title} summary={summary} sessions={sampleSessions} unitHref={sampleHref} />
  );
}
