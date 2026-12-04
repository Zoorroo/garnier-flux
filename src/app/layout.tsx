import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Archivo, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", weight: ["600", "700", "800"] });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "Garnier Plomberie", template: "%s · Garnier Plomberie" },
  description: "Pipeline devis pour une entreprise de plomberie fictive. Projet portfolio.",
  applicationName: "Garnier Flux",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#14284B",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${archivo.variable} ${mono.variable} h-full`}>
      <body className="min-h-full antialiased">
        <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-2">
          Aller au contenu
        </a>
        {children}
      </body>
    </html>
  );
}
