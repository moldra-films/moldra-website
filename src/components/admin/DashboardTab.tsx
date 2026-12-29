"use client";

import { useState } from "react";
import { agendaConflicts } from "@/lib/agenda";
import { useCallSheets } from "./useCallSheets";
import { useAdmin } from "@/context/AdminContext";
import { ArrowDownLeft, ArrowUpRight, Camera, CheckSquare, ChevronRight, Film, Plus, TrendingUp, Users } from "lucide-react";
import { motion } from "framer-motion";
import { requestAction, QuickAction } from "./quickAction";

const card = "rounded-2xl border border-white/5 bg-dark-card p-5 md:p-6";
const heading = "font-display text-sm font-semibold text-white";

const money = (value: number) => "R$\u00a0" + value.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
// Noon avoids a date moving a day back because of the time zone
const toDate = (value: string) => new Date(`${String(value).slice(0, 10)}T12:00:00`);
const shortDate = (value: string) =>
  value ? toDate(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "") : "Sem data";

const rise = (order: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: order * 0.06, duration: 0.35 },
});

export default function DashboardTab({ goTo }: { goTo: (tab: string) => void }) {
  const { projects, clients, transactions, leads, tasks, notifications } = useAdmin();
  const [now] = useState(() => new Date());
  const sheets = useCallSheets();
  const conflicts = agendaConflicts(projects, sheets, now.toLocaleDateString("en-CA"));

  const isRevenue = (t: any) => t.type === "Receita" || t.type === "Entrada" || t.rawType === "Entrada";
  const isExpense = (t: any) => t.type === "Despesa" || t.type === "Saída" || t.rawType === "Saída";
  const isPaid = (t: any) => [t.status, t.rawStatus].some((s) => s === "Pago" || s === "Recebido");
  const isPending = (t: any) => ["Pendente", "A receber", "A pagar", "Agendado"].includes(t.status);
  const total = (list: any[]) => list.reduce((sum, t) => sum + (Number(t.value) || 0), 0);

  const toReceive = transactions.filter((t) => isRevenue(t) && isPending(t));
  const toPay = transactions.filter((t) => isExpense(t) && isPending(t));
  const figures = [
    { label: "Faturamento recebido", value: total(transactions.filter((t) => isRevenue(t) && isPaid(t))), note: "Total já pago", icon: TrendingUp, color: "text-primary" },
    { label: "A receber", value: total(toReceive), note: `${toReceive.length} cobrança(s) em aberto`, icon: ArrowDownLeft, color: "text-green-400" },
    { label: "A pagar", value: total(toPay), note: `${toPay.length} conta(s) em aberto`, icon: ArrowUpRight, color: "text-red-400" },
  ];

  const active = projects.filter((p) => p.status !== "Concluído");
  const upcoming = [...active].sort((a, b) => String(a.dateShoot).localeCompare(String(b.dateShoot))).slice(0, 5);

  // Things with a date that is close or already gone
  const limit = new Date(now.getTime() + 7 * 864e5);
  const attention = [
    ...conflicts.map((c) => ({ key: `c${c.date}${c.kind}${c.name}`, date: c.date, title: `${c.name}: ${c.jobs.join(" e ")}`, kind: "Conflito de agenda", tab: "call-sheets" })),
    ...tasks
      .filter((t) => t.status !== "Concluído" && t.dueDate && toDate(t.dueDate) <= limit)
      .map((t) => ({ key: `t${t.id}`, date: t.dueDate, title: t.title, kind: "Tarefa", tab: "tasks" })),
    ...[...toReceive, ...toPay]
      .filter((t) => t.date && toDate(t.date) <= limit)
      .map((t) => ({ key: `f${t.id}`, date: t.date, title: t.description, kind: isRevenue(t) ? "A receber" : "A pagar", tab: "finance" })),
    ...leads
      .filter((l) => l.nextContact && l.stage !== "Perdido" && l.stage !== "Fechado" && toDate(l.nextContact) <= limit)
      .map((l) => ({ key: `l${l.id}`, date: l.nextContact!, title: l.company || l.name, kind: "Retornar contato", tab: "crm" })),
  ]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 6);

  const year = now.getFullYear();
  const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"].map((label, index) => ({
    label,
    value: total(
      transactions.filter((t) => isRevenue(t) && isPaid(t) && toDate(t.date).getFullYear() === year && toDate(t.date).getMonth() === index)
    ),
  }));
  const bestMonth = Math.max(...months.map((m) => m.value), 1);

  const openLeads = leads.filter((l) => l.stage !== "Fechado" && l.stage !== "Perdido");
  const shortcuts = [
    { label: "Projetos ativos", value: active.length, icon: Film, tab: "projects" },
    { label: "Leads no funil", value: openLeads.length, icon: TrendingUp, tab: "crm" },
    { label: "Clientes", value: clients.length, icon: Users, tab: "crm" },
    { label: "Tarefas abertas", value: tasks.filter((t) => t.status !== "Concluído").length, icon: CheckSquare, tab: "tasks" },
  ];

  const create = (tab: string, action: QuickAction) => () => {
    goTo(tab);
    requestAction(action);
  };
  const actions = [
    { label: "Novo lead", icon: Plus, run: create("crm", "new-lead") },
    { label: "Novo projeto", icon: Plus, run: create("projects", "new-project") },
    { label: "Nova tarefa", icon: Plus, run: create("tasks", "new-task") },
    { label: "Galerias", icon: Camera, run: () => goTo("event-media") },
  ];

  const hour = now.getHours();

  return (
    <div className="space-y-5 p-4 md:p-8">
      <motion.div {...rise(0)} className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">{hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite"}</h2>
          <p className="mt-1 text-sm text-gray-500">
            {now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.map((action, i) => (
            <motion.button
              key={action.label}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={action.run}
              className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold ${
                i === 0 ? "bg-primary text-black" : "border border-white/10 bg-white/5 text-white"
              }`}
            >
              <action.icon className="h-3.5 w-3.5" />
              {action.label}
            </motion.button>
          ))}
        </div>
      </motion.div>

      <motion.div {...rise(1)} className="grid gap-4 md:grid-cols-3">
        {figures.map((figure) => (
          <button key={figure.label} onClick={() => goTo("finance")} className={`${card} cursor-pointer text-left hover:border-primary/30`}>
            <span className="flex items-center justify-between text-xs font-medium text-gray-400">
              {figure.label}
              <figure.icon className={`h-4 w-4 ${figure.color}`} />
            </span>
            <span className="mt-3 block font-display text-3xl font-semibold tabular-nums text-white">{money(figure.value)}</span>
            <span className="mt-1 block text-xs text-gray-500">{figure.note}</span>
          </button>
        ))}
      </motion.div>

      <motion.div {...rise(2)} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {shortcuts.map((item) => (
          <button key={item.label} onClick={() => goTo(item.tab)} className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-white/5 bg-dark-card p-4 text-left hover:border-primary/30">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10">
              <item.icon className="h-4 w-4 text-primary" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl font-semibold tabular-nums text-white">{item.value}</span>
              <span className="block text-xs leading-tight text-gray-500">{item.label}</span>
            </span>
            <ChevronRight className="hidden h-4 w-4 text-gray-600 transition-transform sm:block group-hover:translate-x-1" />
          </button>
        ))}
      </motion.div>

      <motion.div {...rise(3)} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className={`${card} lg:col-span-7`}>
          <div className="mb-4 flex items-center justify-between">
            <h3 className={heading}>Próximas gravações</h3>
            <button onClick={() => goTo("projects")} className="cursor-pointer text-xs text-primary hover:underline">Ver projetos</button>
          </div>
          {upcoming.length === 0 && <p className="py-8 text-center text-xs text-gray-500">Nenhuma gravação agendada.</p>}
          <ul className="divide-y divide-white/5">
            {upcoming.map((p) => (
              <li key={p.id}>
                <button onClick={() => goTo("projects")} className="flex w-full cursor-pointer items-center gap-4 py-3 text-left">
                  <span className="w-14 shrink-0 text-xs font-semibold text-primary">{shortDate(p.dateShoot)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-white">{p.name}</span>
                    <span className="block truncate text-xs text-gray-500">{p.clientName} · {p.location}</span>
                  </span>
                  <span className="shrink-0 rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-gray-400">{p.status}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${card} lg:col-span-5`}>
          <h3 className={`${heading} mb-4`}>Precisa da sua atenção</h3>
          {attention.length === 0 && <p className="py-8 text-center text-xs text-gray-500">Nada vencendo nos próximos 7 dias.</p>}
          <ul className="space-y-2">
            {attention.map((item) => {
              const late = toDate(item.date) < now;
              return (
                <li key={item.key}>
                  <button onClick={() => goTo(item.tab)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-white/5 bg-black/40 px-3 py-2.5 text-left hover:border-primary/30">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${late ? "bg-red-400" : "bg-primary"}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] text-white">{item.title}</span>
                      <span className="block text-xs text-gray-500">{item.kind}</span>
                    </span>
                    <span className={`shrink-0 text-xs ${late ? "text-red-400" : "text-gray-400"}`}>{late ? "Venceu " : ""}{shortDate(item.date)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </motion.div>

      <motion.div {...rise(4)} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className={`${card} lg:col-span-7`}>
          <div className="mb-6 flex items-center justify-between">
            <h3 className={heading}>Receita por mês</h3>
            <span className="text-xs text-gray-500">{year}</span>
          </div>
          <div className="flex h-52 items-stretch gap-2">
            {months.map((month, i) => (
              <div key={month.label} className="group flex flex-1 flex-col items-center gap-2" title={`${month.label}: ${money(month.value)}`}>
                <div className="flex w-full flex-1 items-end justify-center border-b border-white/5">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: month.value ? `${Math.max((month.value / bestMonth) * 100, 4)}%` : "2px" }}
                    transition={{ duration: 0.6, delay: 0.25 + i * 0.03 }}
                    className={`w-full max-w-9 rounded-t-md ${month.value ? "bg-primary/75 group-hover:bg-primary" : "bg-white/10"}`}
                  />
                </div>
                <span className="text-[11px] text-gray-500">{month.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className={`${card} lg:col-span-5`}>
          <h3 className={`${heading} mb-4`}>Últimas atividades</h3>
          {notifications.length === 0 && <p className="py-8 text-center text-xs text-gray-500">Nenhuma atividade registrada.</p>}
          <ul className="max-h-60 space-y-3 overflow-y-auto">
            {[...notifications].reverse().slice(0, 8).map((n) => (
              <li key={n.id} className="flex gap-3">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                <span className="min-w-0">
                  <span className="block text-[13px] text-white">{n.title}</span>
                  <span className="block text-xs text-gray-500">{n.description} · {n.time}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </motion.div>
    </div>
  );
}
