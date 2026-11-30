"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Recharge les données du serveur à intervalle régulier (écran « live »). */
export function AutoRefresh({ seconds = 10 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
