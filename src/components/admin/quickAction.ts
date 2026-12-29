"use client";

import { useEffect, useRef } from "react";

// "Open the new-lead form" requested from outside the tab that owns the form.
export type QuickAction = "new-lead" | "new-project" | "new-task" | "new-proposal" | "new-call-sheet";

let pending: QuickAction | null = null;
let pendingLead: number | null = null;

export function requestAction(action: QuickAction, leadId: number | null = null) {
  pending = action;
  pendingLead = leadId;
  window.dispatchEvent(new Event("moldra-action"));
}

/** The lead a new proposal was asked for, if any. */
export function takeLead() {
  const id = pendingLead;
  pendingLead = null;
  return id;
}

/** `run` may return false when it is not ready yet; it is tried again on the next render. */
export function useQuickAction(action: QuickAction, run: () => void | false) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
    const check = () => {
      if (pending !== action) return;
      pending = null;
      if (latest.current() === false) pending = action;
    };
    check();
    window.addEventListener("moldra-action", check);
    return () => window.removeEventListener("moldra-action", check);
  });
}
