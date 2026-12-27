import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sampleUnit } from "@/learning/sample-lessons";
import { id } from "@/messages/id";
import { SessionPlayer } from "./session-player";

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
  return <SessionPlayer key={session.sessionKey} session={session} hasNext={hasNext} />;
}
