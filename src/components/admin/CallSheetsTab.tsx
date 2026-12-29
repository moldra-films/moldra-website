"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, CopyPlus, ExternalLink, MessageCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { agendaConflicts } from "@/lib/agenda";
import { CallSheet, replyOf } from "@/lib/callSheets";
import { useQuickAction } from "./quickAction";

type Draft = Omit<CallSheet, "id" | "token" | "replies"> & { id?: string };

const field = "w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white focus:border-primary focus:outline-none";
const label = "mb-1 block text-[10px] font-semibold uppercase tracking-wider text-gray-400";
const iconButton = "cursor-pointer rounded-lg border border-white/5 bg-white/5 p-2 text-gray-400 hover:text-white";
const primary = "flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-black hover:bg-[#B39356] disabled:opacity-50";
const addLink = "cursor-pointer text-xs text-primary hover:underline";

const blank: Draft = {
  projectId: null,
  title: "",
  clientName: "",
  shootDate: "",
  callTime: "08:00",
  wrapTime: "",
  address: "",
  contact: "",
  schedule: [{ time: "08:00", activity: "Chegada e montagem" }],
  crew: [{ name: "", role: "", phone: "", time: "" }],
  equipment: [],
  notes: "",
};

const dateLabel = (date: string) => date.split("-").reverse().join("/");

export default function CallSheetsTab() {
  const { projects, equipments, confirmModal } = useAdmin();
  const [sheets, setSheets] = useState<CallSheet[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/call-sheets");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSheets(data);
      setError("");
    } catch (e: any) {
      setError(e.message || "Não foi possível carregar.");
      setSheets([]);
    }
  }, []);

  useEffect(() => {
    load();
    // Answers arrive while the panel is open in another tab
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  useQuickAction("new-call-sheet", () => setDraft({ ...blank }));

  const set = (changes: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...changes } : d));
  const setLine = (i: number, changes: Partial<Draft["schedule"][number]>) =>
    set({ schedule: draft!.schedule.map((l, n) => (n === i ? { ...l, ...changes } : l)) });
  const setPerson = (i: number, changes: Partial<Draft["crew"][number]>) =>
    set({ crew: draft!.crew.map((c, n) => (n === i ? { ...c, ...changes } : c)) });

  // Phones and roles typed before are offered again for the same name
  const known = new Map((sheets || []).flatMap((s) => s.crew).map((c) => [c.name, c]));

  const fillFromProject = (id: number) => {
    const project = projects.find((p) => p.id === id);
    if (!project) return set({ projectId: null });
    set({
      projectId: id,
      title: project.name,
      clientName: project.clientName,
      shootDate: project.dateShoot || "",
      address: project.location || "",
      crew: (project.crew || []).length
        ? project.crew.map((name) => ({ name, role: known.get(name)?.role || "", phone: known.get(name)?.phone || "", time: "" }))
        : draft!.crew,
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    const res = await fetch("/api/call-sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(data.error || "Não foi possível salvar.");
    setDraft(null);
    load();
  };

  const linkOf = (s: CallSheet) => `${window.location.origin}/ordem/${s.token}`;

  const copy = async (s: CallSheet) => {
    await navigator.clipboard.writeText(linkOf(s));
    setCopied(s.id);
    setTimeout(() => setCopied(""), 2000);
  };

  const send = (s: CallSheet) => {
    const message = `Ordem do dia: ${s.title}, ${dateLabel(s.shootDate)}. Chegada ${s.callTime || "a combinar"}.\n${linkOf(s)}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  };

  const remove = (s: CallSheet) =>
    confirmModal({
      title: "Excluir ordem do dia",
      message: `Excluir "${s.title}"? O link deixa de funcionar.`,
      confirmText: "Excluir",
      onConfirm: async () => {
        await fetch(`/api/call-sheets?id=${s.id}`, { method: "DELETE" });
        load();
      },
    });

  const equipmentNames = Array.from(new Set([...equipments.map((e) => e.name), ...(draft?.equipment || [])]));
  const conflicts = draft
    ? agendaConflicts(projects, [...(sheets || []).filter((s) => s.id !== draft.id), draft]).filter((c) => c.date === draft.shootDate)
    : [];
  const allConflicts = agendaConflicts(projects, sheets || []);

  return (
    <div className="space-y-6 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-gray-500">Um link com tudo que a equipe precisa saber no dia da gravação.</p>
        <button onClick={() => setDraft({ ...blank })} disabled={sheets === null} className={primary}>
          <Plus className="h-3.5 w-3.5" />
          Nova ordem do dia
        </button>
      </div>

      {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">{error}</p>}
      {sheets === null && <p className="text-xs text-gray-500">Carregando...</p>}
      {sheets?.length === 0 && !error && (
        <p className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-xs text-gray-500">
          Nenhuma ordem do dia ainda. Escolha um projeto e os dados principais já vêm preenchidos.
        </p>
      )}

      <ul className="space-y-2">
        {sheets?.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-white/5 bg-dark-card p-4">
            <div className="min-w-0 flex-1 basis-60">
              <p className="truncate text-[13px] font-semibold text-white">{s.title}</p>
              <p className="truncate text-xs text-gray-500">
                {dateLabel(s.shootDate)} · chegada {s.callTime || "a combinar"} · {s.crew.length} pessoa(s)
              </p>
            </div>
            {s.crew.length > 0 && (
              <ul className="order-last flex w-full flex-wrap gap-1.5">
                {s.crew.map((person, i) => {
                  const reply = replyOf(s, person);
                  const tone = reply === "yes" ? "border-green-500/20 bg-green-500/10 text-green-400" : reply === "no" ? "border-red-500/20 bg-red-500/10 text-red-400" : "border-white/10 text-gray-500";
                  return (
                    <li key={i} className={`rounded-full border px-2.5 py-1 text-[11px] ${tone}`}>
                      {person.name}: {reply === "yes" ? "confirmou" : reply === "no" ? "não vai" : "sem resposta"}
                    </li>
                  );
                })}
              </ul>
            )}
            {allConflicts.some((c) => c.date === s.shootDate && c.jobs.includes(s.title)) && (
              <span className="rounded-full border border-red-500/20 bg-red-500/10 px-2.5 py-1 text-[11px] text-red-400">Conflito de agenda neste dia</span>
            )}
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => send(s)} className={iconButton} title="Enviar no WhatsApp"><MessageCircle className="h-4 w-4" /></button>
              <button onClick={() => copy(s)} className={iconButton} title="Copiar link">
                {copied === s.id ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
              </button>
              <button onClick={() => window.open(linkOf(s), "_blank", "noopener")} className={iconButton} title="Abrir como a equipe vê"><ExternalLink className="h-4 w-4" /></button>
              <button onClick={() => setDraft({ ...s })} className={iconButton} title="Editar"><Pencil className="h-4 w-4" /></button>
              <button onClick={() => setDraft({ ...s, id: undefined, shootDate: "" })} className={iconButton} title="Duplicar para outro dia"><CopyPlus className="h-4 w-4" /></button>
              <button onClick={() => remove(s)} className={iconButton} title="Excluir"><Trash2 className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
      </ul>

      {draft && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <form onSubmit={save} className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-dark-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/5 px-6 py-4">
              <h3 className="font-display text-sm font-semibold text-white">{draft.id ? "Editar ordem do dia" : "Nova ordem do dia"}</h3>
              <button type="button" onClick={() => setDraft(null)} aria-label="Fechar" className="cursor-pointer text-gray-400 hover:text-white"><X className="h-4 w-4" /></button>
            </div>

            <div className="space-y-4 overflow-y-auto p-6">
              {projects.length > 0 && (
                <label className="block">
                  <span className={label}>Preencher com um projeto</span>
                  <select value={draft.projectId ?? ""} onChange={(e) => fillFromProject(Number(e.target.value))} className={field}>
                    <option value="">Nenhum</option>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <label><span className={label}>Título *</span><input required value={draft.title} onChange={(e) => set({ title: e.target.value })} className={field} /></label>
                <label><span className={label}>Cliente</span><input value={draft.clientName} onChange={(e) => set({ clientName: e.target.value })} className={field} /></label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label><span className={label}>Data *</span><input required type="date" value={draft.shootDate} onChange={(e) => set({ shootDate: e.target.value })} className={field} /></label>
                <label><span className={label}>Chegada</span><input type="time" value={draft.callTime} onChange={(e) => set({ callTime: e.target.value })} className={field} /></label>
                <label><span className={label}>Término previsto</span><input type="time" value={draft.wrapTime} onChange={(e) => set({ wrapTime: e.target.value })} className={field} /></label>
              </div>
              <label className="block"><span className={label}>Endereço</span><input value={draft.address} onChange={(e) => set({ address: e.target.value })} className={field} /></label>
              <label className="block"><span className={label}>Contato no local (nome e telefone)</span><input value={draft.contact} onChange={(e) => set({ contact: e.target.value })} className={field} /></label>

              <div className="space-y-2">
                <span className={label}>Programação</span>
                {draft.schedule.map((line, i) => (
                  <div key={i} className="flex gap-2">
                    <input aria-label="Horário" type="time" value={line.time} onChange={(e) => setLine(i, { time: e.target.value })} className={`${field} !w-28`} />
                    <input aria-label="Atividade" placeholder="Ex: Entrevista com o diretor" value={line.activity} onChange={(e) => setLine(i, { activity: e.target.value })} className={`${field} min-w-0 flex-1`} />
                    <button type="button" aria-label="Remover horário" onClick={() => set({ schedule: draft.schedule.filter((_, n) => n !== i) })} className={iconButton}><X className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
                <button type="button" onClick={() => set({ schedule: [...draft.schedule, { time: "", activity: "" }] })} className={addLink}>+ Adicionar horário</button>
              </div>

              <div className="space-y-2">
                <span className={label}>Equipe (nome, função, WhatsApp, chegada se for diferente)</span>
                <datalist id="crew-names">{Array.from(known.keys()).map((n) => <option key={n} value={n} />)}</datalist>
                {draft.crew.map((person, i) => (
                  <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-[1.4fr_1fr_1fr_6.5rem_auto]">
                    <input
                      aria-label="Nome"
                      placeholder="Nome"
                      list="crew-names"
                      value={person.name}
                      onChange={(e) => {
                        const past = known.get(e.target.value);
                        setPerson(i, { name: e.target.value, role: person.role || past?.role || "", phone: person.phone || past?.phone || "" });
                      }}
                      className={field}
                    />
                    <input aria-label="Função" placeholder="Função" value={person.role} onChange={(e) => setPerson(i, { role: e.target.value })} className={field} />
                    <input aria-label="WhatsApp" placeholder="WhatsApp" value={person.phone} onChange={(e) => setPerson(i, { phone: e.target.value })} className={field} />
                    <input aria-label="Chegada" type="time" value={person.time} onChange={(e) => setPerson(i, { time: e.target.value })} className={field} />
                    <button type="button" aria-label="Remover pessoa" onClick={() => set({ crew: draft.crew.filter((_, n) => n !== i) })} className={`${iconButton} justify-self-start`}><X className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
                <button type="button" onClick={() => set({ crew: [...draft.crew, { name: "", role: "", phone: "", time: "" }] })} className={addLink}>+ Adicionar pessoa</button>
              </div>

              <div>
                <span className={label}>Equipamentos</span>
                {equipmentNames.length === 0 && <p className="text-[11px] text-gray-500">Cadastre em Equipamentos para marcar aqui.</p>}
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {equipmentNames.map((name) => (
                    <label key={name} className="flex cursor-pointer items-center gap-2 text-xs text-gray-400">
                      <input
                        type="checkbox"
                        checked={draft.equipment.includes(name)}
                        onChange={(e) => set({ equipment: e.target.checked ? [...draft.equipment, name] : draft.equipment.filter((n) => n !== name) })}
                      />
                      {name}
                    </label>
                  ))}
                </div>
              </div>

              {conflicts.length > 0 && (
                <ul className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-[11px] text-red-400">
                  {conflicts.map((c) => <li key={c.kind + c.name}>{c.name} está em: {c.jobs.join(" e ")}.</li>)}
                </ul>
              )}

              <label className="block">
                <span className={label}>Observações (roupa, estacionamento, alimentação...)</span>
                <textarea rows={3} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} className={field} />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-white/5 px-6 py-4">
              <button type="button" onClick={() => setDraft(null)} className="cursor-pointer rounded-xl border border-white/10 px-4 py-2.5 text-xs text-gray-400">Cancelar</button>
              <button type="submit" disabled={saving} className={primary}>{saving ? "Salvando..." : "Salvar"}</button>
            </div>
          </form>
        </motion.div>
      )}
    </div>
  );
}
