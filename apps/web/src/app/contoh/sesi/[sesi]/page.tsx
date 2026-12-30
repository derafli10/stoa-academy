import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { feedbackAccess } from "@/feedback/access";
import { SamplePlayer } from "@/learning/player/sample-player";
import { sampleUnit } from "@/learning/sample-lessons";
import { id } from "@/messages/id";
import { sampleHref } from "../../sample";

type Props = Readonly<{ params: Promise<{ sesi: string }> }>;

export const dynamicParams = false;
export const generateStaticParams = () =>
  sampleUnit.sessions.map(({ number }) => ({ sesi: String(number) }));

const findSession = async (params: Props["params"]) => {
  const { sesi } = await params;
  return sampleUnit.sessions.find(({ number }) => String(number) === sesi);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const session = await findSession(params);
  return { title: `${session?.title ?? ""} | ${id.meta.title}` };
}

export default async function SessionPage({ params }: Props) {
  const session = await findSession(params);
  if (!session) notFound();
  const hasNext = sampleUnit.sessions.some(({ number }) => number === session.number + 1);
  return (
    <SamplePlayer
      key={session.sessionKey}
      session={session}
      hasNext={hasNext}
      unitHref={sampleHref}
      hasFeedback={feedbackAccess(process.env).sample}
    />
  );
}
