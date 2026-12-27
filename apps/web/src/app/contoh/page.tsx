import type { Metadata } from "next";
import { Roadmap } from "@/learning/roadmap";
import { SampleDashboard } from "@/learning/sample-views";
import { id } from "@/messages/id";
import { sampleHref, sampleSessions } from "./sample";

export const metadata: Metadata = { title: `${id.home.tryDemo} | ${id.meta.title}` };

export default function SampleDashboardPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">{id.learn.dashboard}</h1>
      <SampleDashboard sessions={sampleSessions} unitHref={sampleHref} />
      <Roadmap />
    </>
  );
}
