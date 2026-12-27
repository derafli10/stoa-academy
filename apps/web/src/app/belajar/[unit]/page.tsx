import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAccount } from "@/auth/server";
import { getDashboard } from "@/learning/server";
import { SessionList } from "@/learning/session-list";
import { UnitView } from "@/learning/unit-view";
import { id } from "@/messages/id";

export const metadata: Metadata = { title: `${id.learn.openUnit} | ${id.meta.title}` };

export default async function UnitPage({ params }: Readonly<{ params: Promise<{ unit: string }> }>) {
  await requireAccount("ready");
  const [{ unit: unitCode }, { units }] = await Promise.all([params, getDashboard()]);
  const unit = units.find((entry) => entry.unitCode === unitCode);
  if (!unit) notFound();
  return (
    <UnitView title={unit.title} summary={unit.summary}>
      {unit.isOpen ? (
        <SessionList sessions={unit.sessions} unitHref={`/belajar/${unitCode}`} />
      ) : (
        <p className="mt-6 text-lg">{id.learn.unitLocked}</p>
      )}
    </UnitView>
  );
}
