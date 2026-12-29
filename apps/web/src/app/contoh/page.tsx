import type { Metadata } from "next";
import { pageTitle } from "@/components/styles";
import { Roadmap } from "@/learning/roadmap";
import { sampleUnit } from "@/learning/sample-lessons";
import { SampleDashboard } from "@/learning/sample-views";
import { id } from "@/messages/id";
import { sampleHref, sampleSessions } from "./sample";

export const metadata: Metadata = { title: `${id.home.tryDemo} | ${id.meta.title}` };

export default function SampleDashboardPage() {
  return (
    <>
      <h1 className={`${pageTitle} mb-6`}>{id.learn.dashboard}</h1>
      <SampleDashboard title={sampleUnit.title} sessions={sampleSessions} unitHref={sampleHref} />
      <Roadmap />
    </>
  );
}
