"use client";

import { useEffect, useState } from "react";
import type { CallSheet } from "@/lib/callSheets";

/** Call sheets for agenda warnings; an empty list if they cannot be read. */
export function useCallSheets() {
  const [sheets, setSheets] = useState<CallSheet[]>([]);
  useEffect(() => {
    fetch("/api/call-sheets")
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setSheets(data))
      .catch(() => {});
  }, []);
  return sheets;
}
