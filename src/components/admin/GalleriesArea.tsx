"use client";

import { useState } from "react";
import EventMediaTab from "./EventMediaTab";
import PrivateGalleriesTab from "./PrivateGalleriesTab";

export default function GalleriesArea() {
  const [mode, setMode] = useState<"sale" | "private">("sale");
  const tab = (value: typeof mode, label: string) => (
    <button
      type="button"
      onClick={() => setMode(value)}
      aria-pressed={mode === value}
      className={`rounded-full px-5 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer ${mode === value ? "bg-primary text-black" : "border border-white/10 text-gray-400"}`}
    >
      {label}
    </button>
  );

  return (
    <>
      <div className="flex gap-2 px-6 pt-6 md:px-8">
        {tab("sale", "Galerias à venda")}
        {tab("private", "Privadas (link)")}
      </div>
      {mode === "sale" ? <EventMediaTab /> : <PrivateGalleriesTab />}
    </>
  );
}
