import { getServiceRepository } from "../../../../lib/data/repository";
import { renderInvoicePdf } from "../../../../lib/pdf";
import { invoiceTokenSchema } from "../../../../lib/validation/schemas";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!invoiceTokenSchema.safeParse(token).success) return new Response("Lien invalide.", { status: 404 });
  const view = await getServiceRepository().getInvoice(token);
  if (!view) return new Response("Facture introuvable.", { status: 404 });
  const bytes = await renderInvoicePdf(view);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${view.invoice.number}.pdf"`,
    },
  });
}
