import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { longDate } from "./domain/dates";
import { formatEuro, lineAmount } from "./domain/money";
import type { InvoiceView, PublicQuote } from "./data/views";

function pdfText(value: string): string {
  return value
    .normalize("NFC")
    .replaceAll("\u202f", " ")
    .replaceAll("\u00a0", " ")
    .replaceAll("\u2019", "'")
    .replaceAll("\u2013", "-")
    .replaceAll("\u2014", "-")
    .replaceAll("œ", "oe")
    .replaceAll("Œ", "OE");
}

export async function renderQuotePdf(view: PublicQuote): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const draw = (text: string, x: number, y: number, size = 11, strong = false) => {
    page.drawText(pdfText(text), { x, y, size, font: strong ? bold : font, color: rgb(0.08, 0.16, 0.29) });
  };
  draw("Garnier Plomberie", 48, 790, 18, true);
  draw("Entreprise fictive · 12 rue Carnot, 74000 Annecy", 48, 770, 9);
  draw(`Devis ${view.quote.number}`, 48, 736, 14, true);
  draw(view.customerName, 48, 716);
  draw(view.subtitle, 48, 700, 10);
  let y = 660;
  for (const line of view.lines) {
    draw(line.label, 48, y);
    draw(`${line.quantity}   ${formatEuro(lineAmount(line))}`, 400, y);
    y -= 22;
  }
  y -= 10;
  draw(`Total HT ${formatEuro(view.totals.ht)}`, 48, y);
  draw(`TVA ${formatEuro(view.totals.vat)}`, 48, y - 18);
  draw(`Total TTC ${formatEuro(view.totals.ttc)}`, 48, y - 36, 12, true);
  draw(`Acompte 30 % ${formatEuro(view.totals.deposit)}`, 48, y - 56, 12, true);
  if (view.signature) {
    draw(`Signé par ${view.signature.signerName}`, 48, y - 96, 11, true);
    draw(`${longDate(view.signature.signedAt)} · IP ${view.signature.ip}`, 48, y - 112, 10);
  } else {
    draw("En attente de signature du client.", 48, y - 96, 10);
  }
  draw("Projet portfolio · aucune valeur contractuelle réelle.", 48, 48, 8);
  return doc.save();
}

export async function renderInvoicePdf(view: InvoiceView): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const draw = (text: string, x: number, y: number, size = 11, strong = false) => {
    page.drawText(pdfText(text), { x, y, size, font: strong ? bold : font, color: rgb(0.08, 0.16, 0.29) });
  };
  draw(view.companyName, 48, 790, 18, true);
  draw("Facture d'acompte", 48, 760, 14, true);
  draw(view.invoice.number, 48, 740);
  draw(`Client : ${view.customerName}`, 48, 710);
  draw(`Devis ${view.quoteNumber}`, 48, 692);
  draw(`Émise le ${longDate(view.invoice.issuedAt)}`, 48, 674, 10);
  let y = 630;
  for (const line of view.lines) {
    draw(line.label, 48, y, 10);
    draw(formatEuro(lineAmount(line)), 430, y, 10);
    y -= 18;
  }
  draw(`Total TTC du devis ${formatEuro(view.totals.ttc)}`, 48, y - 10);
  draw(`Acompte à régler ${formatEuro(view.invoice.amountCents)}`, 48, y - 36, 13, true);
  draw("Projet portfolio · facture fictive, à ne pas payer.", 48, 48, 8);
  return doc.save();
}
