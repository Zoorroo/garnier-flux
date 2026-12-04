import { z } from "zod";
import { LOST_REASONS, WORK_TYPES } from "../domain/types";

export const loginSchema = z.object({
  email: z.email("Indiquez une adresse e-mail valide."),
  password: z.string().min(1, "Indiquez le mot de passe."),
});

export const demandSchema = z.object({
  fullName: z.string().trim().min(2, "Indiquez votre nom.").max(80),
  email: z.email("Indiquez une adresse e-mail valide."),
  phone: z.string().trim().min(6, "Indiquez un téléphone.").max(20),
  workType: z.enum(WORK_TYPES),
  description: z.string().trim().min(10, "Décrivez la situation en quelques mots.").max(2000),
  postalCode: z.string().regex(/^\d{5}$/, "Indiquez un code postal à 5 chiffres."),
  hasPhoto: z.boolean(),
  photoName: z.string().max(120).nullable(),
});

export const signatureSchema = z.object({
  signerName: z.string().trim().min(2, "Indiquez le nom qui signe.").max(80),
  accepted: z.literal(true, { error: "Cochez la case pour signer." }),
});

export const loseSchema = z.object({
  dealId: z.uuid(),
  reason: z.enum(LOST_REASONS),
});

export const quoteTokenSchema = z.string().regex(/^devis-[A-Za-z0-9]{12,80}$/, "Lien de devis invalide.");
export const invoiceTokenSchema = z.string().regex(/^fac-[A-Za-z0-9]{12,80}$/, "Lien de facture invalide.");

export type DemandInput = z.infer<typeof demandSchema>;

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Le formulaire est incomplet.";
}
