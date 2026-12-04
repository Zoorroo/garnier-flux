import { TopBar } from "../../../components/top-bar";
import { requireUser } from "../../../lib/auth/current-user";
import { isDemoMode } from "../../../lib/demo";
import { resetDemoAction, runRemindersAction } from "../../../server/actions";

export const instant = false;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ok, erreur } = await searchParams;
  const user = await requireUser();
  const demo = isDemoMode();
  return (
    <>
      <TopBar userName={user.firstName} title={<h1 className="text-2xl font-semibold">Réglages</h1>} />
      <div className="max-w-xl space-y-4 px-4 py-6 md:px-7">
        {ok ? <p className="rounded-lg bg-[#E7F8EE] px-3 py-2 text-sm text-[#027A48]">Les données de démonstration ont été rechargées.</p> : null}
        {erreur ? <p className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">Action impossible dans ce mode.</p> : null}
        <section className="rounded-[14px] border border-line bg-white p-5">
          <h2 className="font-semibold">Relances J+3 et J+7</h2>
          <p className="mt-2 text-sm text-muted">Même traitement que la route cron <code className="font-mono text-xs">/api/cron/relances</code>, prévue à 7 h.</p>
          <form action={runRemindersAction} className="mt-4">
            <button className="rounded-[10px] bg-navy px-4 py-2 text-sm font-semibold text-white">Lancer les relances</button>
          </form>
        </section>
        <section className="rounded-[14px] border border-line bg-white p-5">
          <h2 className="font-semibold">Données de démonstration</h2>
          <p className="mt-2 text-sm text-muted">
            {demo ? "Le fichier .data/demo-db.json est ignoré par git. Cette action recharge la semaine du 21 novembre 2025." : "Connecté à Supabase. La réinitialisation du fichier démo est désactivée."}
          </p>
          {demo ? (
            <form action={resetDemoAction} className="mt-4">
              <button className="rounded-[10px] border border-line px-4 py-2 text-sm font-semibold">Réinitialiser les données</button>
            </form>
          ) : null}
        </section>
      </div>
    </>
  );
}
