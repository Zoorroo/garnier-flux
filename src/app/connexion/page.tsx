import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../../lib/auth/demo-login";
import { getOptionalUser } from "../../lib/auth/current-user";
import { Ribbon } from "../../components/ribbon";
import { loginAction } from "../../server/actions";

export const instant = false;

export default function LoginPage({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-paper" />}>
      <Login searchParams={searchParams} />
    </Suspense>
  );
}

async function Login({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const existing = await getOptionalUser();
  if (existing) redirect("/");
  const { erreur } = await searchParams;
  return (
    <main id="contenu" className="grid min-h-screen lg:grid-cols-[420px_1fr]">
      <section className="flex flex-col justify-between bg-navy px-8 py-10 text-white">
        <p className="font-display text-lg font-extrabold">
          Garnier<span className="text-yellow">.</span> Plomberie
        </p>
        <div>
          <h1 className="font-display text-3xl font-extrabold">Aucune demande ne se perd.</h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/80">
            Deux personnes, des demandes par téléphone, formulaire et e-mail. Le devis part le jour même, jamais sans la validation de Marc.
          </p>
        </div>
        <p className="text-xs text-white/60">Projet portfolio · entreprise fictive</p>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <h2 className="font-display text-2xl font-extrabold text-navy">Connexion</h2>
          <p className="mt-1 text-sm text-muted">Mot de passe de démonstration : {DEMO_PASSWORD}</p>
          {erreur ? <p className="mt-4 rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">Identifiants incorrects.</p> : null}
          <form action={loginAction} className="mt-6 space-y-3">
            <label className="field">
              Adresse e-mail
              <input name="email" type="email" autoComplete="username" required defaultValue="marc.garnier@garnier-plomberie.fr" />
            </label>
            <label className="field">
              Mot de passe
              <input name="password" type="password" autoComplete="current-password" required defaultValue={DEMO_PASSWORD} />
            </label>
            <button className="w-full rounded-[10px] bg-navy py-3 font-semibold text-white">Se connecter</button>
          </form>
          <div className="mt-6 space-y-2">
            {DEMO_ACCOUNTS.map((account) => (
              <form key={account.id} action={loginAction}>
                <input type="hidden" name="email" value={account.email} />
                <input type="hidden" name="password" value={DEMO_PASSWORD} />
                <button className="flex w-full items-center justify-between rounded-[10px] border border-line bg-white px-3 py-2 text-sm">
                  <span>{account.name}</span>
                  <span className="font-normal text-muted">{account.blurb}</span>
                </button>
              </form>
            ))}
          </div>
        </div>
      </section>
      <Ribbon />
    </main>
  );
}
