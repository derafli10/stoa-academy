import type { Metadata } from "next";
import { NotFoundMessage } from "@/components/not-found-message";
import { SitePage } from "@/components/page-frame";
import { id } from "@/messages/id";

export const metadata: Metadata = { title: `${id.notFound.heading} | ${id.meta.title}` };

export default function NotFound() {
  return (
    <SitePage width="max-w-3xl">
      <NotFoundMessage />
    </SitePage>
  );
}
