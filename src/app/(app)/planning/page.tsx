import Link from "next/link";
import { TopBar } from "../../../components/top-bar";
import { requireUser } from "../../../lib/auth/current-user";
import { getRepository } from "../../../lib/data/repository";
import { longDate } from "../../../lib/domain/dates";

export const instant = false;

export default async function PlanningPage() {
  const user = await requireUser();
  const rows = await getRepository().listInterventions();
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = groups.get(row.scheduledOn) ?? [];
    list.push(row);
    groups.set(row.scheduledOn, list);
  }
  return (
    <>
      <TopBar userName={user.firstName} title={<h1 className="text-2xl font-semibold">Planning</h1>} aside={<p className="text-sm text-muted">{rows.length} interventions</p>} />
      <div className="space-y-6 px-4 py-6 md:px-7">
        {[...groups.entries()].map(([day, items]) => (
          <section key={day}>
            <h2 className="text-sm font-semibold text-muted">{longDate(`${day}T12:00:00.000Z`)}</h2>
            <ul className="mt-2 space-y-2">
              {items.map((item) => (
                <li key={item.id}>
                  <Link href={`/affaires/${item.dealId}`} className="flex items-center justify-between rounded-[10px] border border-line bg-white px-4 py-3 text-sm">
                    <span>
                      <b>{item.customerName}</b>
                      <span className="mt-0.5 block text-muted">{item.subtitle}</span>
                    </span>
                    <span className="text-muted">{item.slotLabel}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {rows.length === 0 ? <p className="text-sm text-muted">Aucune intervention planifiée.</p> : null}
      </div>
    </>
  );
}
