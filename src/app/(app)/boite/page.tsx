import { TopBar } from "../../../components/top-bar";
import { requireUser } from "../../../lib/auth/current-user";
import { getRepository } from "../../../lib/data/repository";

export const instant = false;

export default async function MailboxPage({ searchParams }: { searchParams: Promise<{ relances?: string }> }) {
  const { relances } = await searchParams;
  const user = await requireUser();
  const emails = await getRepository().listEmails();
  return (
    <>
      <TopBar userName={user.firstName} title={<h1 className="text-2xl font-semibold">Boîte d’envoi</h1>} aside={<p className="text-sm text-muted">Journal local · Resend hors démonstration</p>} />
      <div className="space-y-3 px-4 py-6 md:px-7">
        {relances ? <p className="rounded-lg bg-[#E7F8EE] px-3 py-2 text-sm text-[#027A48]">Relances exécutées.</p> : null}
        {emails.map((email) => (
          <article key={email.id} className="rounded-[14px] border border-line bg-white p-4">
            <p className="text-xs text-muted">
              {new Date(email.createdAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} · {email.to} · {email.delivery}
            </p>
            <h2 className="mt-1 font-semibold">{email.subject}</h2>
            <pre className="mt-3 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink">{email.text}</pre>
          </article>
        ))}
        {emails.length === 0 ? <p className="text-sm text-muted">Aucun message.</p> : null}
      </div>
    </>
  );
}
