"use client";

import { useEffect, useRef } from "react";

// "Open the new-lead form" requested from outside the tab that owns the form.
export type QuickAction = "new-lead" | "new-project" | "new-task";

let pending: QuickAction | null = null;

export function requestAction(action: QuickAction) {
  pending = action;
  window.dispatchEvent(new Event("moldra-action"));
}

export function useQuickAction(action: QuickAction, run: () => void) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
    const check = () => {
      if (pending !== action) return;
      pending = null;
      latest.current();
    };
    check();
    window.addEventListener("moldra-action", check);
    return () => window.removeEventListener("moldra-action", check);
  });
}
