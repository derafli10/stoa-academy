import type { Metadata } from "next";
import { sampleUnit } from "@/learning/sample-lessons";
import { SampleSessionList } from "@/learning/sample-views";
import { UnitView } from "@/learning/unit-view";
import { id } from "@/messages/id";
import { sampleHref, sampleSessions } from "../sample";

export const metadata: Metadata = { title: `${sampleUnit.title} | ${id.meta.title}` };

export default function SampleUnitPage() {
  return (
    <UnitView title={sampleUnit.title} summary={sampleUnit.summary}>
      <SampleSessionList sessions={sampleSessions} unitHref={sampleHref} />
    </UnitView>
  );
}
