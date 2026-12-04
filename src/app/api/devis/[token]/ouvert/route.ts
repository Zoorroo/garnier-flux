import { getServiceRepository } from "../../../../../lib/data/repository";
import { quoteTokenSchema } from "../../../../../lib/validation/schemas";

export async function POST(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!quoteTokenSchema.safeParse(token).success) return new Response(null, { status: 404 });
  await getServiceRepository().recordOpen(token);
  return new Response(null, { status: 204 });
}
