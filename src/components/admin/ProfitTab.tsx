"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Trash2 } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { COST_CATEGORIES, ProjectCost, profitOf } from "@/lib/projectProfit";
import { brl } from "@/lib/proposals";

const field = "w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white focus:border-primary focus:outline-none";
const today = () => new Date().toLocaleDateString("en-CA");
const emptyForm = () => ({ category: COST_CATEGORIES[0], description: "", value: "", date: today(), paid: false });
const tone = (profit: number) => (profit < 0 ? "text-red-400" : "text-green-400");

export default function ProfitTab() {
  const { projects, confirmModal } = useAdmin();
  const [costs, setCosts] = useState<ProjectCost[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/project-costs");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCosts(data);
      setError("");
    } catch (e: any) {
      setError(e.message || "Não foi possível carregar os custos.");
      setCosts([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: React.FormEvent, projectId: number) => {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/project-costs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, projectId }) });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(data.error || "Não foi possível salvar.");
    // Keep category and date: costs of one shoot are usually typed in a row
    setForm((f) => ({ ...f, description: "", value: "" }));
    load();
  };

  const remove = (cost: ProjectCost) =>
    confirmModal({
      title: "Excluir custo",
      message: `Excluir "${cost.description}" (${brl(cost.value)})? Ele também sai do financeiro.`,
      confirmText: "Excluir",
      onConfirm: async () => {
        await fetch(`/api/project-costs?id=${cost.id}`, { method: "DELETE" });
        load();
      },
    });

  if (costs === null) return <p className="p-8 text-xs text-gray-500">Carregando...</p>;

  const list = [...projects].sort((a, b) => String(b.dateShoot).localeCompare(String(a.dateShoot)));
  const costsOf = (id: number) => costs.filter((c) => c.projectId === id);
  const total = profitOf(
    list.reduce((sum, p) => sum + (p.budget || 0), 0),
    list.flatMap((p) => costsOf(p.id)),
  );

  return (
    <div className="space-y-6 p-4 md:p-8">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Valor dos projetos", brl(total.spent + total.profit), "text-white"],
          ["Custos lançados", brl(total.spent), "text-white"],
          [`Lucro${total.margin === null ? "" : ` (${total.margin}%)`}`, brl(total.profit), tone(total.profit)],
        ].map(([title, value, color]) => (
          <div key={title} className="rounded-2xl border border-white/5 bg-dark-card p-4">
            <p className="text-[11px] text-gray-500">{title}</p>
            <p className={`font-display text-xl font-semibold tabular-nums ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">{error}</p>}
      {list.length === 0 && (
        <p className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-xs text-gray-500">Nenhum projeto ainda.</p>
      )}

      <ul className="space-y-2">
        {list.map((project) => {
          const items = costsOf(project.id);
          const result = profitOf(project.budget || 0, items);
          const expanded = open === project.id;
          return (
            <li key={project.id} className="rounded-2xl border border-white/5 bg-dark-card">
              <button
                aria-expanded={expanded}
                onClick={() => {
                  setOpen(expanded ? null : project.id);
                  setForm(emptyForm());
                }}
                className="flex w-full cursor-pointer flex-wrap items-center gap-x-6 gap-y-2 p-4 text-left"
              >
                <span className="min-w-0 flex-1 basis-52">
                  <span className="block truncate text-[13px] font-semibold text-white">{project.name}</span>
                  <span className="block truncate text-xs text-gray-500">{project.clientName}</span>
                </span>
                <span className="text-xs text-gray-500">Valor <b className="tabular-nums text-white">{brl(project.budget || 0)}</b></span>
                <span className="text-xs text-gray-500">Custos <b className="tabular-nums text-white">{brl(result.spent)}</b></span>
                <span className={`text-sm font-semibold tabular-nums ${items.length ? tone(result.profit) : "text-gray-500"}`}>
                  {items.length ? `${brl(result.profit)}${result.margin === null ? "" : ` · ${result.margin}%`}` : "sem custos"}
                </span>
                <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${expanded ? "rotate-180" : ""}`} />
              </button>

              {expanded && (
                <div className="space-y-3 border-t border-white/5 p-4">
                  {items.map((cost) => (
                    <div key={cost.id} className="flex items-center gap-3 text-xs">
                      <span className="min-w-0 flex-1 truncate text-white">
                        {cost.description}
                        <span className="text-gray-500"> · {cost.category} · {cost.date.split("-").reverse().join("/")} · {cost.paid ? "pago" : "a pagar"}</span>
                      </span>
                      <span className="tabular-nums text-white">{brl(cost.value)}</span>
                      <button onClick={() => remove(cost)} aria-label="Excluir custo" className="cursor-pointer text-gray-500 hover:text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  ))}

                  <form onSubmit={(e) => add(e, project.id)} className="grid grid-cols-2 gap-2 lg:grid-cols-[1.2fr_1.6fr_7rem_9rem_auto_auto]">
                    <select aria-label="Categoria" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={field}>
                      {COST_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                    <input aria-label="Descrição" placeholder="Descrição (ex: cachê do João)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={field} />
                    <input aria-label="Valor" required type="number" min="0.01" step="0.01" placeholder="R$" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className={field} />
                    <input aria-label="Data" required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={field} />
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-gray-400">
                      <input type="checkbox" checked={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.checked })} />
                      Já pago
                    </label>
                    <button type="submit" disabled={saving} className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-black disabled:opacity-50">
                      {saving ? "Salvando..." : "Lançar"}
                    </button>
                  </form>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
