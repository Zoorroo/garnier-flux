import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = "http://127.0.0.1:3000";
const dir = "docs/screenshots";

async function main() {
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${base}/connexion`);
  await page.getByLabel("Adresse e-mail").fill("marc.garnier@garnier-plomberie.fr");
  await page.getByLabel("Mot de passe").fill("garnier-demo");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(`${base}/`);
  await page.goto(`${base}/reglages`);
  await page.getByRole("button", { name: "Réinitialiser les données" }).click();
  await page.getByText("Les données de démonstration ont été rechargées.").waitFor();

  await page.goto(`${base}/`);
  await page.getByRole("link", { name: /Mme Dupuis/ }).waitFor();
  await page.screenshot({ path: `${dir}/affaires.png` });

  await page.goto(`${base}/flux`);
  await page.getByRole("button", { name: "Tester le flux" }).waitFor();
  await page.screenshot({ path: `${dir}/flux.png` });

  await page.goto(`${base}/demande`);
  await page.getByRole("heading", { name: /Votre devis/ }).waitFor();
  await page.screenshot({ path: `${dir}/demande.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${dir}/demande-mobile.png` });

  const quote = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  await quote.goto(`${base}/devis/devis-bernard000001`);
  await quote.getByRole("heading", { name: /Devis pour/ }).waitFor();
  await quote.screenshot({ path: `${dir}/devis.png` });

  await browser.close();
  console.log("screenshots written");
}

main();
