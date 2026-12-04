import { getServiceRepository } from "../../../../lib/data/repository";
import { appToday } from "../../../../lib/demo";
import { qualificationPayload } from "../../../../lib/domain/qualify";
import { requiredSecret, secretsMatch } from "../../../../lib/secrets";
import { ingestDemand } from "../../../../server/pipeline";
import { demandSchema, firstIssue } from "../../../../lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const secret = requiredSecret("WEBHOOK_SECRET", "demo-webhook");
    if (!secretsMatch(request.headers.get("x-garnier-secret"), secret)) {
      return Response.json({ error: "Secret invalide." }, { status: 401 });
    }
    const body: unknown = await request.json();
    const parsed = demandSchema.safeParse(body);
    if (!parsed.success) return Response.json({ error: firstIssue(parsed.error) }, { status: 400 });
    const id = await ingestDemand(parsed.data, "webhook");
    const view = await getServiceRepository().getDeal(id, appToday());
    return Response.json({
      id,
      stage: view?.deal.stage ?? null,
      qualification: view ? qualificationPayload(view.qualification) : null,
    });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Demande refusée." }, { status: 500 });
  }
}
