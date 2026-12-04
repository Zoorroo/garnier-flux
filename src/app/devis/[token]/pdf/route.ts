import { getServiceRepository } from "../../../../lib/data/repository";
import { renderQuotePdf } from "../../../../lib/pdf";
import { quoteTokenSchema } from "../../../../lib/validation/schemas";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!quoteTokenSchema.safeParse(token).success) return new Response("Lien invalide.", { status: 404 });
  const view = await getServiceRepository().getPublicQuote(token);
  if (!view) return new Response("Devis introuvable.", { status: 404 });
  const bytes = await renderQuotePdf(view);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${view.quote.number}.pdf"`,
    },
  });
}
