import Link from "next/link";
import { id } from "@/messages/id";

/** The name of the product with its mark: three columns that carry one beam. */
export function Brand({ href }: Readonly<{ href: string }>) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-2.5 rounded font-head text-lg font-extrabold tracking-tight text-brand focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <svg aria-hidden="true" viewBox="0 0 24 22" fill="currentColor" className="size-6 shrink-0">
        <path d="M1 1h22v4H1zM3 7h4v9H3zM10 7h4v9h-4zM17 7h4v9h-4zM1 18h22v3H1z" />
      </svg>
      {id.meta.title}
    </Link>
  );
}
