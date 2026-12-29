import { Suspense, type ReactNode } from "react";
import { getReviewQueue, orUnknown } from "@/learning/server";
import { id } from "@/messages/id";
import { AppNav } from "./app-nav";
import { Brand } from "./brand";
import { Main, SkipLink } from "./page-frame";

/** The number appears when it is known. Without it, the link still works. */
async function DueReviews() {
  const count = (await orUnknown(getReviewQueue()))?.due.length ?? 0;
  if (count === 0) return null;
  return (
    <span className="min-w-5.5 rounded-full bg-brand px-1.5 text-center text-sm leading-5.5 font-semibold text-white">
      {count}
      <span className="sr-only"> {id.nav.due}</span>
    </span>
  );
}

/** Around every page of a signed-in learner. The pages check the account themselves. */
export function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <SkipLink />
      <header
        data-site-chrome
        className="flex flex-wrap items-center justify-between gap-x-6 border-b border-line py-3"
      >
        <Brand href="/belajar" />
        <AppNav
          dueReviews={
            <Suspense fallback={null}>
              <DueReviews />
            </Suspense>
          }
        />
      </header>
      <Main>{children}</Main>
    </div>
  );
}
