"use client";

import { useEffect, useState } from "react";
import { useAdmin } from "@/context/AdminContext";
import { brl, totals } from "@/lib/proposals";
import { cashOf, countBy, salesOf, totalBy } from "@/lib/report";

const card = "rounded-2xl border border-white/5 bg-dark-card p-5";

function Bars({ title, note, rows, format }: { title: string; note: string; rows: [string, number][]; format?: (v: number) => string }) {
  const top = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <section className={card}>
      <h3 className="font-display text-sm font-semibold text-white">{title}</h3>
      <p className="mb-3 text-[11px] text-gray-500">{note}</p>
      {rows.length === 0 && <p className="text-xs text-gray-500">Sem dados ainda.</p>}
      <ul className="space-y-2">
        {rows.map(([label, value]) => (
          <li key={label} className="text-xs">
            <div className="flex justify-between gap-3 text-gray-400">
              <span className="truncate">{label}</span>
              <span className="tabular-nums text-white">{format ? format(value) : value}</span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-white/5">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(value / top) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ReportTab() {
  const { transactions, leads, projects } = useAdmin();
  const [month, setMonth] = useState(() => new Date().toLocaleDateString("en-CA").slice(0, 7));
  const [proposals, setProposals] = useState<any[]>([]);
  const [costs, setCosts] = useState<any[]>([]);

  useEffect(() => {
    const load = (url: string, set: (list: any[]) => void) =>
      fetch(url)
        .then((r) => r.json())
        .then((data) => Array.isArray(data) && set(data))
        .catch(() => {});
    load("/api/proposals", setProposals);
    load("/api/project-costs", setCosts);
  }, []);

  const cash = cashOf(transactions, month);
  const sales = salesOf(proposals.map((p) => ({ ...p, total: totals(p).total })), month);
  const shoots = projects.filter((p) => p.dateShoot?.startsWith(month)).length;

  const figures = [
    ["Recebido", brl(cash.received), "text-white"],
    ["Gasto", brl(cash.spent), "text-white"],
    ["Resultado", brl(cash.result), cash.result < 0 ? "text-red-400" : "text-green-400"],
    ["Propostas aprovadas", `${sales.approved} · ${brl(sales.approvedValue)}`, "text-white"],
    ["Fechamento das enviadas", sales.rate === null ? "sem envios" : `${sales.rate}% de ${sales.sent}`, "text-white"],
    ["Gravações no mês", String(shoots), "text-white"],
  ];

  return (
    <div className="space-y-6 p-4 md:p-8">
      <label className="flex items-center gap-3 text-xs text-gray-500">
        Mês
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" />
      </label>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {figures.map(([title, value, color]) => (
          <div key={title} className={card}>
            <p className="text-[11px] text-gray-500">{title}</p>
            <p className={`font-display text-xl font-semibold tabular-nums ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Bars title="Custos de projeto" note="Lançados no mês, por tipo" rows={totalBy(costs, month)} format={brl} />
        <Bars title="De onde vêm os contatos" note="Todos os leads atuais, não só do mês" rows={countBy(leads.map((l) => l.source))} />
        <Bars title="Por que perdemos" note="Todos os leads perdidos" rows={countBy(leads.filter((l) => l.stage === "Perdido").map((l) => l.lostReason))} />
      </div>
    </div>
  );
}
