"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-checks a pending payment every 5 s for up to a minute. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => (++n > 12 ? clearInterval(id) : router.refresh()), 5000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}
