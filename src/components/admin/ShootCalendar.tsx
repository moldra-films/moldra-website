"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { agendaConflicts } from "@/lib/agenda";
import { useCallSheets } from "./useCallSheets";
import type { Project } from "@/context/AdminContext";

const two = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/** Month view with the shoot and delivery dates of every project. */
export default function ShootCalendar({ projects, onSelect }: { projects: Project[]; onSelect: (p: Project) => void }) {
  const [today] = useState(() => new Date());
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

  const sheets = useCallSheets();
  const conflicts = agendaConflicts(projects, sheets);

  const move = (step: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + step, 1));
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(month.getDay()).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => iso(new Date(month.getFullYear(), month.getMonth(), i + 1))),
  ];
  const title = month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const navButton = "cursor-pointer rounded-lg border border-white/5 bg-white/5 p-2 text-gray-400 hover:text-white";

  return (
    <div className="space-y-4 rounded-2xl border border-white/5 bg-dark-card p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={() => move(-1)} aria-label="Mês anterior" className={navButton}><ChevronLeft className="h-4 w-4" /></button>
          <button onClick={() => move(1)} aria-label="Próximo mês" className={navButton}><ChevronRight className="h-4 w-4" /></button>
          <h3 className="ml-1 font-display text-sm font-semibold text-white first-letter:uppercase">{title}</h3>
          <button
            onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}
            className="ml-2 cursor-pointer text-xs text-primary hover:underline"
          >
            Hoje
          </button>
        </div>
        <div className="flex gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> Gravação</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-green-400" /> Entrega</span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
          <span key={d} className="text-center text-[10px] font-semibold uppercase text-gray-500">{d}</span>
        ))}
        {cells.map((day, i) => {
          if (!day) return <span key={`empty-${i}`} />;
          const events = [
            ...projects.filter((p) => p.dateShoot?.slice(0, 10) === day).map((p) => ({ p, shoot: true })),
            ...projects.filter((p) => p.dateDelivery?.slice(0, 10) === day).map((p) => ({ p, shoot: false })),
          ];
          const isToday = day === iso(today);
          const clashes = conflicts.filter((c) => c.date === day);
          return (
            <div key={day} className={`min-h-20 min-w-0 space-y-1 rounded-lg border p-1.5 ${isToday ? "border-primary/60" : "border-white/5"}`}>
              <span className={`block text-[11px] ${isToday ? "font-bold text-primary" : "text-gray-500"}`}>{Number(day.slice(8))}</span>
              {clashes.length > 0 && (
                <span title={clashes.map((c) => `${c.name}: ${c.jobs.join(" e ")}`).join("\n")} className="block truncate rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-400">
                  Conflito
                </span>
              )}
              {events.map(({ p, shoot }) => (
                <button
                  key={`${p.id}-${shoot}`}
                  onClick={() => onSelect(p)}
                  title={`${shoot ? "Gravação" : "Entrega"}: ${p.name}`}
                  className={`block w-full cursor-pointer truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium ${
                    shoot ? "bg-primary/15 text-primary" : "bg-green-500/10 text-green-400"
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
