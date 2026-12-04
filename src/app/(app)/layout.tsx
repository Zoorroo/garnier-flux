import { Suspense, type ReactNode } from "react";
import { Ribbon } from "../../components/ribbon";
import { requireUser } from "../../lib/auth/current-user";

export const instant = false;

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}

async function Frame({ children }: { children: ReactNode }) {
  await requireUser();
  return (
    <>
      <div id="contenu" className="min-h-screen bg-canvas pb-24">
        {children}
      </div>
      <Ribbon />
    </>
  );
}
