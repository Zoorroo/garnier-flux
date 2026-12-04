"use client";

import { useEffect, useRef } from "react";

export function OpenBeacon({ token }: { token: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void fetch(`/api/devis/${token}/ouvert`, { method: "POST" });
  }, [token]);
  return null;
}
