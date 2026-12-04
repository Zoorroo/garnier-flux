import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-navy">Page introuvable</h1>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-navy underline">
          Retour aux affaires
        </Link>
      </div>
    </main>
  );
}
