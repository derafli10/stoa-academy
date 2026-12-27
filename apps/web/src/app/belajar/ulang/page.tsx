import type { Metadata } from "next";
import { requireAccount } from "@/auth/server";
import { ReviewPlayer } from "@/learning/player/review-player";
import { getReviewQueue } from "@/learning/server";
import { id } from "@/messages/id";

export const metadata: Metadata = { title: `${id.review.heading} | ${id.meta.title}` };

export default async function ReviewPage() {
  const { timezone } = await requireAccount("ready");
  return <ReviewPlayer queue={await getReviewQueue()} timeZone={timezone} />;
}
