import { TopBar } from "../../../components/top-bar";
import { FluxBoard } from "../../../components/flux-board";
import { requireUser } from "../../../lib/auth/current-user";
import { qualificationPayload, qualifyWithRules, SAMPLE_DEMAND } from "../../../lib/domain/qualify";

export const instant = false;

export default async function FluxPage() {
  const user = await requireUser();
  const initial = JSON.stringify(qualificationPayload(qualifyWithRules(SAMPLE_DEMAND)), null, 2);
  return (
    <>
      <TopBar userName={user.firstName} title={<h1 className="text-2xl font-semibold">Flux</h1>} aside={<p className="text-sm text-muted">Le pipeline tourne dans l’application. n8n reste une intégration optionnelle.</p>} />
      <FluxBoard initial={initial} />
    </>
  );
}
