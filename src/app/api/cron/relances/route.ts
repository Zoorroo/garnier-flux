import { runDueReminders } from "../../../../server/pipeline";
import { requiredSecret, secretsMatch } from "../../../../lib/secrets";

async function handle(request: Request) {
  try {
    const secret = requiredSecret("CRON_SECRET", "demo-cron");
    const header = request.headers.get("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
    if (!secretsMatch(token, secret)) {
      return Response.json({ error: "Non autorisé." }, { status: 401 });
    }
    const sent = await runDueReminders();
    return Response.json({ sent });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Relances interrompues." }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
