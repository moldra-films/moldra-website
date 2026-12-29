"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { brl, brDate, DEFAULT_CONTRACT, isExpired, Proposal, totals } from "@/lib/proposals";
import { takeLead, useQuickAction } from "./quickAction";

type Draft = Omit<Proposal, "id" | "token" | "status"> & { id?: string };

const field = "w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white focus:border-primary focus:outline-none";
const label = "mb-1 block text-[10px] font-semibold uppercase tracking-wider text-gray-400";
const iconButton = "cursor-pointer rounded-lg border border-white/5 bg-white/5 p-2 text-gray-400 hover:text-white";
const primary = "flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-black hover:bg-[#B39356] disabled:opacity-50";

const today = () => new Date().toLocaleDateString("en-CA");
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString("en-CA");

export default function ProposalsTab() {
  const { leads, clients, serviceTypes, confirmModal } = useAdmin();
  const [proposals, setProposals] = useState<Proposal[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/proposals");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setProposals(data);
      setError("");
    } catch (e: any) {
      setError(e.message || "Não foi possível carregar as propostas.");
      setProposals([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const blank = (leadId: number | null): Draft => {
    const lead = leads.find((l) => l.id === leadId);
    return {
      leadId: lead?.id ?? null,
      clientName: lead?.name || "",
      company: lead?.company || "",
      email: lead?.email || "",
      whatsapp: lead?.whatsapp || "",
      title: lead ? `${lead.projectType} - ${lead.company || lead.name}` : "",
      serviceType: lead?.projectType || serviceTypes[0] || "",
      items: [{ description: "", qty: 1, price: lead?.value || 0 }],
      discount: 0,
      entryPercent: 50,
      deliveryDays: 15,
      shootDate: "",
      validUntil: inDays(15),
      notes: "",
      // Reuse the last contract, so company details are typed only once
      contractText: proposals?.find((p) => p.contractText && !p.contractText.includes("[preencher"))?.contractText || DEFAULT_CONTRACT,
    };
  };

  useQuickAction("new-proposal", () => {
    // Wait for the list, so the last contract can be reused
    if (proposals === null) return false;
    setDraft(blank(takeLead()));
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    const res = await fetch("/api/proposals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(data.error || "Não foi possível salvar.");
    setDraft(null);
    load();
  };

  const linkOf = (p: Proposal) => `${window.location.origin}/proposta/${p.token}`;

  // Handing the link to the client is what publishes the proposal
  const publish = async (p: Proposal) => {
    if (p.status !== "draft") return;
    await fetch("/api/proposals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, send: true }) });
    await load();
  };

  const share = (p: Proposal, how: "copy" | "open") => {
    const run = async () => {
      await publish(p);
      if (how === "open") window.open(linkOf(p), "_blank", "noopener");
      else {
        await navigator.clipboard.writeText(linkOf(p));
        setCopied(p.id);
        setTimeout(() => setCopied(""), 2000);
      }
    };
    if (p.status === "draft" && p.contractText.includes("[preencher")) {
      confirmModal({
        title: "Contrato incompleto",
        message: "O contrato ainda tem campos [preencher]. O cliente vai ver assim. Liberar o link mesmo assim?",
        confirmText: "Liberar",
        variant: "warning",
        onConfirm: run,
      });
    } else run();
  };

  const remove = (p: Proposal) =>
    confirmModal({
      title: "Excluir proposta",
      message: `Excluir "${p.title}"? O link deixa de funcionar.`,
      confirmText: "Excluir",
      onConfirm: async () => {
        await fetch(`/api/proposals?id=${p.id}`, { method: "DELETE" });
        load();
      },
    });

  const statusOf = (p: Proposal) => {
    if (p.status === "approved") return ["Aprovada", "border-green-500/20 bg-green-500/10 text-green-400"];
    if (p.status === "declined") return ["Recusada", "border-red-500/20 bg-red-500/10 text-red-400"];
    if (p.status === "draft") return ["Rascunho", "border-white/10 bg-white/5 text-gray-400"];
    if (isExpired(p, today())) return ["Vencida", "border-red-500/20 bg-red-500/10 text-red-400"];
    return ["Aguardando cliente", "border-primary/20 bg-primary/10 text-primary"];
  };

  const set = (changes: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...changes } : d));
  const setItem = (index: number, changes: Partial<Draft["items"][number]>) =>
    set({ items: draft!.items.map((item, i) => (i === index ? { ...item, ...changes } : item)) });

  const waiting = (proposals || []).filter((p) => p.status === "sent" && !isExpired(p, today()));
  const sum = draft ? totals(draft) : null;

  return (
    <div className="space-y-6 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-gray-500">
          Aguardando resposta: <span className="font-semibold text-white">{brl(waiting.reduce((s, p) => s + totals(p).total, 0))}</span> em {waiting.length} proposta(s)
        </p>
        <button onClick={() => setDraft(blank(null))} disabled={proposals === null} className={primary}>
          <Plus className="h-3.5 w-3.5" />
          Nova proposta
        </button>
      </div>

      {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">{error}</p>}

      {proposals === null && <p className="text-xs text-gray-500">Carregando...</p>}
      {proposals?.length === 0 && !error && (
        <p className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-xs text-gray-500">
          Nenhuma proposta ainda. Crie uma aqui ou pelo botão de proposta em um lead do funil.
        </p>
      )}

      <ul className="space-y-2">
        {proposals?.map((p) => {
          const [status, tone] = statusOf(p);
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-white/5 bg-dark-card p-4">
              <div className="min-w-0 flex-1 basis-60">
                <p className="truncate text-[13px] font-semibold text-white">{p.title}</p>
                <p className="truncate text-xs text-gray-500">
                  {p.company || p.clientName} · {p.status === "approved" ? `aprovada por ${p.approvedName}` : `válida até ${brDate(p.validUntil)}`}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-white">{brl(totals(p).total)}</span>
              <span className={`rounded-full border px-2.5 py-1 text-[11px] ${tone}`}>{status}</span>
              <div className="flex gap-1.5">
                <button onClick={() => share(p, "copy")} className={iconButton} title="Copiar link do cliente">
                  {copied === p.id ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
                </button>
                <button onClick={() => share(p, "open")} className={iconButton} title="Abrir como o cliente vê"><ExternalLink className="h-4 w-4" /></button>
                {p.status !== "approved" && (
                  <>
                    <button onClick={() => setDraft({ ...p })} className={iconButton} title="Editar (volta a ser rascunho)"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => remove(p)} className={iconButton} title="Excluir"><Trash2 className="h-4 w-4" /></button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {draft && sum && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <motion.form onSubmit={save} className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-dark-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/5 px-6 py-4">
              <h3 className="font-display text-sm font-semibold text-white">{draft.id ? "Editar proposta" : "Nova proposta"}</h3>
              <button type="button" onClick={() => setDraft(null)} aria-label="Fechar" className="cursor-pointer text-gray-400 hover:text-white"><X className="h-4 w-4" /></button>
            </div>

            <div className="space-y-4 overflow-y-auto p-6">
              {!draft.id && leads.length > 0 && (
                <label className="block">
                  <span className={label}>Preencher com um lead</span>
                  <select value={draft.leadId ?? ""} onChange={(e) => setDraft(blank(Number(e.target.value) || null))} className={field}>
                    <option value="">Nenhum</option>
                    {leads.filter((l) => l.stage !== "Fechado" && l.stage !== "Perdido").map((l) => (
                      <option key={l.id} value={l.id}>{l.company || l.name} · {l.name}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <label><span className={label}>Nome do contato *</span><input required list="proposal-clients" value={draft.clientName} onChange={(e) => set({ clientName: e.target.value })} className={field} /></label>
                <datalist id="proposal-clients">{clients.map((c) => <option key={c.id} value={c.name} />)}</datalist>
                <label><span className={label}>Empresa</span><input value={draft.company} onChange={(e) => set({ company: e.target.value })} className={field} /></label>
                <label><span className={label}>E-mail</span><input type="email" value={draft.email} onChange={(e) => set({ email: e.target.value })} className={field} /></label>
                <label><span className={label}>WhatsApp</span><input value={draft.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} className={field} /></label>
                <label><span className={label}>Título *</span><input required value={draft.title} onChange={(e) => set({ title: e.target.value })} className={field} /></label>
                <label>
                  <span className={label}>Serviço</span>
                  <select value={draft.serviceType} onChange={(e) => set({ serviceType: e.target.value })} className={field}>
                    {Array.from(new Set([draft.serviceType, ...serviceTypes].filter(Boolean))).map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
              </div>

              <div className="space-y-2">
                <span className={label}>Itens (descrição, quantidade, valor unitário)</span>
                {draft.items.map((item, i) => (
                  <div key={i} className="flex gap-2">
                    <input aria-label="Descrição" placeholder="Ex: Diária de filmagem" value={item.description} onChange={(e) => setItem(i, { description: e.target.value })} className={`${field} min-w-0 flex-1`} />
                    <input aria-label="Quantidade" type="number" min="0" step="any" value={item.qty} onChange={(e) => setItem(i, { qty: Number(e.target.value) })} className={`${field} !w-16`} />
                    <input aria-label="Valor unitário" type="number" min="0" step="0.01" value={item.price} onChange={(e) => setItem(i, { price: Number(e.target.value) })} className={`${field} !w-28`} />
                    <button type="button" aria-label="Remover item" onClick={() => set({ items: draft.items.filter((_, n) => n !== i) })} className={iconButton}><X className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
                <button type="button" onClick={() => set({ items: [...draft.items, { description: "", qty: 1, price: 0 }] })} className="cursor-pointer text-xs text-primary hover:underline">+ Adicionar item</button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label><span className={label}>Desconto (R$)</span><input type="number" min="0" step="0.01" value={draft.discount} onChange={(e) => set({ discount: Number(e.target.value) })} className={field} /></label>
                <label><span className={label}>Entrada (%)</span><input type="number" min="0" max="100" value={draft.entryPercent} onChange={(e) => set({ entryPercent: Number(e.target.value) })} className={field} /></label>
                <label><span className={label}>Entrega (dias)</span><input type="number" min="0" value={draft.deliveryDays} onChange={(e) => set({ deliveryDays: Number(e.target.value) })} className={field} /></label>
                <label><span className={label}>Data da gravação</span><input type="date" value={draft.shootDate} onChange={(e) => set({ shootDate: e.target.value })} className={field} /></label>
                <label><span className={label}>Válida até</span><input type="date" value={draft.validUntil} onChange={(e) => set({ validUntil: e.target.value })} className={field} /></label>
                <div><span className={label}>Total</span><p className="font-display text-lg font-semibold text-white">{brl(sum.total)}</p></div>
              </div>

              <label className="block"><span className={label}>Observações para o cliente</span><textarea rows={3} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} className={field} /></label>

              <details className="rounded-xl border border-white/5 p-3">
                <summary className="cursor-pointer text-xs font-semibold text-white">Contrato</summary>
                <p className="my-2 text-[11px] text-gray-500">
                  Modelo inicial, peça a um advogado para revisar. As partes entre chaves, como {"{total}"}, são preenchidas sozinhas.
                </p>
                <textarea aria-label="Texto do contrato" rows={12} value={draft.contractText} onChange={(e) => set({ contractText: e.target.value })} className={field} />
                <button type="button" onClick={() => set({ contractText: DEFAULT_CONTRACT })} className="mt-1 cursor-pointer text-[11px] text-gray-500 hover:text-white">Voltar ao modelo original</button>
              </details>
            </div>

            <div className="flex justify-end gap-2 border-t border-white/5 px-6 py-4">
              <button type="button" onClick={() => setDraft(null)} className="cursor-pointer rounded-xl border border-white/10 px-4 py-2.5 text-xs text-gray-400">Cancelar</button>
              <button type="submit" disabled={saving} className={primary}>{saving ? "Salvando..." : "Salvar rascunho"}</button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </div>
  );
}
