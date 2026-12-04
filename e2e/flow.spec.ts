import { expect, test, type Page } from "@playwright/test";

async function login(page: Page) {
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill("marc.garnier@garnier-plomberie.fr");
  await page.getByLabel("Mot de passe").fill("garnier-demo");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL("/");
}

test.beforeEach(async ({ page }) => {
  await page.context().clearCookies();
  await login(page);
  await page.goto("/reglages");
  await page.getByRole("button", { name: "Réinitialiser les données" }).click();
  await expect(page.getByText("Les données de démonstration ont été rechargées.")).toBeVisible();
});

test("le kanban reprend la semaine de démonstration", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Affaires — Garnier Plomberie/ })).toBeVisible();
  await expect(page.getByText("Cette semaine : 14 demandes")).toBeVisible();
  await expect(page.getByRole("link", { name: /Mme Dupuis/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /M\. Roche/ })).toBeVisible();
  await expect(page.getByText("brouillon prêt").first()).toBeVisible();
  await expect(page.getByText("relance J+3 programmée").first()).toBeVisible();
});

test("une demande incomplète n'envoie rien, un devis validé se signe", async ({ page }) => {
  await page.goto("/demande");
  await page.getByLabel("Votre nom").fill("M. Recruteur");
  await page.getByLabel("E-mail").fill("recruteur@clients.demo");
  await page.getByLabel("Téléphone").fill("06 12 34 56 78");
  await page.getByRole("button", { name: "Fuite" }).click();
  await page.getByLabel("Décrivez la situation").fill("Fuite sous l'évier de la cuisine, l'eau coule au sol, c'est urgent.");
  await page.getByLabel("Code postal").fill("74000");
  await page.getByRole("button", { name: "Recevoir mon devis →" }).click();
  await expect(page.getByRole("heading", { name: "Demande enregistrée." })).toBeVisible();
  await expect(page.getByText("photo de la fuite")).toBeVisible();

  await page.goto("/boite");
  await expect(page.getByText("recruteur@clients.demo")).toHaveCount(0);

  await page.goto("/");
  await page.getByRole("link", { name: /M\. Recruteur/ }).click();
  await expect(page.getByRole("heading", { name: "M. Recruteur" })).toBeVisible();
  await expect(page.getByRole("banner").getByText("photo manquante demandée")).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: /M\. Roche/ }).click();
  await page.getByRole("button", { name: "Valider et envoyer" }).click();
  await expect(page.getByRole("link", { name: "Ouvrir la page de signature" })).toBeVisible();
  await page.getByRole("link", { name: "Ouvrir la page de signature" }).click();
  await expect(page.getByRole("heading", { name: /Devis pour M\. Roche/ })).toBeVisible();
  await page.getByLabel("Nom complet").fill("Henri Roche");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Signer le devis en ligne" }).click();
  await expect(page.getByRole("heading", { name: "Devis signé" })).toBeVisible();
  await expect(page.getByText("Henri Roche")).toBeVisible();
  await expect(page.getByRole("link", { name: /Facture d.acompte/ })).toBeVisible();

  await page.goto("/planning");
  await expect(page.getByRole("link", { name: /M\. Roche/ })).toBeVisible();

  await page.goto("/reglages");
  await page.getByRole("button", { name: "Lancer les relances" }).click();
  await expect(page.getByText("Relances exécutées.")).toBeVisible();
  await expect(page.getByText("bernard@clients.demo").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /Votre devis DEV-2025-104 est toujours valable/ })).toBeVisible();
});

test("le formulaire reste lisible sur mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demande");
  await expect(page.getByRole("heading", { name: /Votre devis, sans attendre/ })).toBeVisible();
  await expect(page.getByText("Ce que reçoit le client")).toBeHidden();
  await expect(page.getByRole("button", { name: "Recevoir mon devis →" })).toBeVisible();
});
