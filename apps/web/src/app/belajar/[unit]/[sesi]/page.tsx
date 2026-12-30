import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAccount } from "@/auth/server";
import { getFeedbackOffer } from "@/feedback/server";
import { AccountPlayer } from "@/learning/player/account-player";
import { getLesson } from "@/learning/server";
import { id } from "@/messages/id";

type Props = Readonly<{ params: Promise<{ unit: string; sesi: string }> }>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sesi } = await params;
  return { title: `${id.learn.sessionNumber(Number(sesi))} | ${id.meta.title}` };
}

export default async function SessionPage({ params }: Props) {
  const { userId } = await requireAccount("ready");
  const { unit, sesi } = await params;
  if (!/^[1-9]\d?$/.test(sesi)) notFound();
  const lesson = await getLesson(unit, Number(sesi));
  if (!lesson) notFound();
  const hasWriting = Object.keys(lesson.writingVersions).length > 0;
  return (
    <AccountPlayer
      key={lesson.sessionId}
      lesson={lesson}
      unitCode={unit}
      learnerId={userId}
      offer={hasWriting ? await getFeedbackOffer() : null}
    />
  );
}
