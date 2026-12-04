import Link from "next/link";
import { TopBar } from "../../components/top-bar";
import { requireUser } from "../../lib/auth/current-user";
import { getRepository } from "../../lib/data/repository";
import { stageCounts } from "../../lib/data/views";
import { appToday } from "../../lib/demo";
import { STAGE_META } from "../../lib/domain/present";

export const instant = false;

export default async function BoardPage() {
  const user = await requireUser();
  const board = await getRepository().getBoard(appToday());
  const counts = stageCounts(board.cards);
  return (
    <>
      <TopBar
        userName={user.firstName}
        title={
          <h1 className="text-[20px] font-semibold tracking-tight">
            Affaires — Garnier Plomberie
            <small className="mt-1 block font-normal text-muted md:mt-0 md:ml-2.5 md:inline">
              Pipeline alimenté par le flux · données de démonstration
            </small>
          </h1>
        }
        aside={<p className="text-sm text-ink">Cette semaine : {board.weekCount} demandes</p>}
      />
      <div className="flex gap-3.5 overflow-x-auto px-4 py-5 md:px-7">
        {STAGE_META.map((column) => (
          <section key={column.stage} className="w-[240px] shrink-0 md:w-auto md:min-w-0 md:flex-1" aria-labelledby={column.stage}>
            <h2 id={column.stage} className="mb-2 flex items-center justify-between border-t-[3px] px-1 pt-2.5 text-[13px] font-semibold" style={{ borderColor: column.color }}>
              {column.label}
              <span className="font-medium text-muted">{counts[column.stage]}</span>
            </h2>
            <div className="space-y-2.5">
              {board.cards
                .filter((card) => card.stage === column.stage)
                .map((card) => (
                  <Link key={card.id} href={`/affaires/${card.id}`} className="block rounded-[10px] border border-line bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-navy/30">
                    <b className="block text-sm">{card.title}</b>
                    <small className="mt-1 block leading-snug text-muted">{card.subtitle}</small>
                    <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] ${card.badgeTone === "auto" ? "bg-auto-bg text-auto" : "bg-[#eef1f7] text-[#46506a]"}`}>
                      {card.badgeTone === "auto" ? `✦ ${card.badge}` : card.badge}
                    </span>
                  </Link>
                ))}
            </div>
          </section>
        ))}
      </div>
      <p className="px-4 text-xs text-muted md:px-7">Chaque carte est créée par le flux. Rien ne part au client sans la validation de l’artisan.</p>
    </>
  );
}
