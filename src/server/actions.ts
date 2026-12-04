"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "../lib/auth/current-user";
import { verifyDemoLogin } from "../lib/auth/demo-login";
import { SESSION_COOKIE, signSession } from "../lib/auth/session";
import { getRepository } from "../lib/data/repository";
import { isDemoMode } from "../lib/demo";
import { DomainError } from "../lib/domain/types";
import { clientIp } from "../lib/secrets";
import { createClient } from "../lib/supabase/server";
import { demandSchema, firstIssue, loginSchema, loseSchema, signatureSchema } from "../lib/validation/schemas";
import { ingestDemand, loseDeal, prepareDeal, runDueReminders, sendDeal, signDeal } from "./pipeline";

export type ActionState = { error?: string; ok?: string };

function failure(error: unknown): string {
  if (typeof error === "object" && error !== null && "digest" in error && String((error as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) {
    throw error;
  }
  if (error instanceof DomainError) return error.message;
  console.error(error);
  return "L'opération n'a pas abouti. Réessayez.";
}

export async function loginAction(formData: FormData) {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) redirect("/connexion?erreur=1");
  if (isDemoMode()) {
    const id = verifyDemoLogin(parsed.data.email, parsed.data.password);
    if (!id) redirect("/connexion?erreur=1");
    const store = await cookies();
    store.set(SESSION_COOKIE, signSession(id), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    redirect("/");
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) redirect("/connexion?erreur=1");
  redirect("/");
}

export async function logoutAction() {
  if (!isDemoMode()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/connexion");
}

export async function createDemandAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = demandSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    workType: formData.get("workType"),
    description: formData.get("description"),
    postalCode: formData.get("postalCode"),
    hasPhoto: formData.get("hasPhoto") === "true",
    photoName: formData.get("photoName") ? String(formData.get("photoName")) : null,
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const dealId = await ingestDemand(parsed.data, "formulaire");
    redirect(`/demande/merci?affaire=${dealId}`);
  } catch (error) {
    return { error: failure(error) };
  }
}

export async function prepareDraftAction(formData: FormData) {
  const user = await requireUser();
  const dealId = String(formData.get("dealId") ?? "");
  try {
    await prepareDeal(user, dealId);
  } catch (error) {
    redirect(`/affaires/${dealId}?erreur=${encodeURIComponent(failure(error))}`);
  }
  revalidatePath(`/affaires/${dealId}`);
  redirect(`/affaires/${dealId}`);
}

export async function sendQuoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const dealId = String(formData.get("dealId") ?? "");
  const quantities: Record<string, number> = {};
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("qty:") || typeof value !== "string") continue;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 99) return { error: "Les quantités sont des entiers entre 0 et 99." };
    quantities[key.slice(4)] = parsed;
  }
  try {
    await sendDeal(user, dealId, quantities);
  } catch (error) {
    return { error: failure(error) };
  }
  revalidatePath("/");
  revalidatePath(`/affaires/${dealId}`);
  revalidatePath("/boite");
  redirect(`/affaires/${dealId}`);
}

export async function loseDealAction(formData: FormData) {
  const user = await requireUser();
  const parsed = loseSchema.safeParse({ dealId: formData.get("dealId"), reason: formData.get("reason") });
  const dealId = String(formData.get("dealId") ?? "");
  if (!parsed.success) redirect(`/affaires/${dealId}?erreur=${encodeURIComponent(firstIssue(parsed.error))}`);
  try {
    await loseDeal(user, parsed.data.dealId, parsed.data.reason);
  } catch (error) {
    redirect(`/affaires/${dealId}?erreur=${encodeURIComponent(failure(error))}`);
  }
  revalidatePath("/");
  redirect(`/affaires/${parsed.data.dealId}`);
}

export async function signQuoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const token = String(formData.get("token") ?? "");
  const parsed = signatureSchema.safeParse({
    signerName: formData.get("signerName"),
    accepted: formData.get("accepted") === "on" ? true : false,
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const headerStore = await headers();
    await signDeal(token, parsed.data.signerName, parsed.data.accepted, clientIp(headerStore.get("x-forwarded-for")), headerStore.get("user-agent") ?? "");
  } catch (error) {
    return { error: failure(error) };
  }
  revalidatePath(`/devis/${token}`);
  redirect(`/devis/${token}?signe=1`);
}

export async function runRemindersAction(): Promise<void> {
  await requireUser();
  await runDueReminders();
  revalidatePath("/");
  revalidatePath("/boite");
  redirect("/boite?relances=1");
}

export async function resetDemoAction(): Promise<void> {
  await requireUser();
  if (!isDemoMode()) redirect("/reglages?erreur=1");
  await getRepository().resetDemo();
  revalidatePath("/");
  redirect("/reglages?ok=1");
}
