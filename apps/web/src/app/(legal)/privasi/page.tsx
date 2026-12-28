import type { Metadata } from "next";
import { readLegalDocument } from "@/legal/documents";
import { id } from "@/messages/id";

export const dynamic = "force-static";
export const metadata: Metadata = { title: `${id.legal.privacy} | ${id.meta.title}` };

export default function PrivacyPage() {
  return <div dangerouslySetInnerHTML={{ __html: readLegalDocument("privacy") }} />;
}
