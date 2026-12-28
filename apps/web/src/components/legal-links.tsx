import Link from "next/link";
import { id } from "@/messages/id";
import { textButton } from "./styles";

export function LegalLinks() {
  return (
    <nav aria-label={id.legal.label} className="flex flex-wrap gap-x-6">
      <Link href="/privasi" className={textButton}>
        {id.legal.privacy}
      </Link>
      <Link href="/ketentuan" className={textButton}>
        {id.legal.terms}
      </Link>
    </nav>
  );
}
