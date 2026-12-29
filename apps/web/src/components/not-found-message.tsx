import Link from "next/link";
import { id } from "@/messages/id";
import { column, pageTitle, primaryButton, textButton } from "./styles";

const { notFound: text } = id;

export function NotFoundMessage() {
  return (
    <div className={column}>
      <h1 className={pageTitle}>{text.heading}</h1>
      <p className="mt-3 text-lg text-muted">{text.hint}</p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href="/belajar" className={primaryButton}>
          {text.learn}
        </Link>
        <Link href="/" className={textButton}>
          {text.home}
        </Link>
      </div>
    </div>
  );
}
