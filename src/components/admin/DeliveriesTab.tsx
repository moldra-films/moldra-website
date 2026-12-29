"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, ExternalLink, MessageCircle, Plus, Trash2, Upload, X } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";

interface Delivery {
  id: string;
  token: string;
  title: string;
  clientName: string;
  files: { id: string; name: string; size: number }[];
  expiresAt: string | null;
  downloads: number;
  firstDownloadedAt: string | null;
}

const field = "w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white focus:border-primary focus:outline-none";
const iconButton = "cursor-pointer rounded-lg border border-white/5 bg-white/5 p-2 text-gray-400 hover:text-white";
const primary = "cursor-pointer rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-black disabled:opacity-50";
const day = (date: string) => new Date(date).toLocaleDateString("pt-BR");
const empty = { title: "", clientName: "", message: "", days: 30 };

export default function DeliveriesTab() {
  const { projects, confirmModal } = useAdmin();
  const [list, setList] = useState<Delivery[] | null>(null);
  const [form, setForm] = useState<typeof empty | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState<{ id: string; text: string } | null>(null);
  const [copied, setCopied] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/deliveries");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setList(data);
    } catch (e: any) {
      setError(e.message || "Não foi possível carregar.");
      setList([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const call = async (body: object) => {
    const res = await fetch("/api/deliveries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Não foi possível salvar.");
    return data;
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await call(form!);
      setForm(null);
      setError("");
    } catch (err: any) {
      setError(err.message);
    }
    load();
  };

  const upload = async (delivery: Delivery, files: File[]) => {
    setError("");
    try {
      for (const [i, file] of files.entries()) {
        setSending({ id: delivery.id, text: `Enviando ${i + 1} de ${files.length}: ${file.name}` });
        const slot = await call({ action: "upload", id: delivery.id, name: file.name, type: file.type });
        const sent = await fetch(slot.uploadUrl, { method: "PUT", headers: { "Content-Type": slot.type }, body: file });
        if (!sent.ok) throw new Error(`O envio de ${file.name} falhou.`);
        await call({ action: "attach", id: delivery.id, fileId: slot.fileId, key: slot.key, name: file.name, size: file.size });
      }
    } catch (err: any) {
      setError(err.message || "Falha no envio.");
    }
    setSending(null);
    load();
  };

  const linkOf = (d: Delivery) => `${window.location.origin}/entrega/${d.token}`;

  const remove = (d: Delivery) =>
    confirmModal({
      title: "Excluir entrega",
      message: `Excluir "${d.title}" e seus ${d.files.length} arquivo(s)? O link deixa de funcionar.`,
      confirmText: "Excluir",
      onConfirm: async () => {
        await fetch(`/api/deliveries?id=${d.id}`, { method: "DELETE" });
        load();
      },
    });

  const removeFile = (d: Delivery, file: Delivery["files"][number]) =>
    confirmModal({
      title: "Excluir arquivo",
      message: `Excluir "${file.name}" desta entrega?`,
      confirmText: "Excluir",
      onConfirm: async () => {
        await call({ action: "remove", id: d.id, fileId: file.id }).catch((e) => setError(e.message));
        load();
      },
    });

  return (
    <div className="space-y-6 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-gray-500">Um link para o cliente baixar os arquivos finais.</p>
        <button onClick={() => setForm({ ...empty })} className={`${primary} flex items-center gap-1.5`}>
          <Plus className="h-3.5 w-3.5" /> Nova entrega
        </button>
      </div>

      {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">{error}</p>}

      {form && (
        <form onSubmit={create} className="grid gap-3 rounded-2xl border border-white/10 bg-dark-card p-4 sm:grid-cols-2">
          <input aria-label="Título" required placeholder="Título (ex: Vídeo final da obra)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={field} />
          <input aria-label="Cliente" list="delivery-clients" placeholder="Cliente" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} className={field} />
          <datalist id="delivery-clients">{Array.from(new Set(projects.map((p) => p.clientName))).map((n) => <option key={n} value={n} />)}</datalist>
          <textarea aria-label="Mensagem" placeholder="Mensagem para o cliente (opcional)" rows={2} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={`${field} sm:col-span-2`} />
          <label className="flex items-center gap-2 text-xs text-gray-500">
            Disponível por
            <select value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} className={`${field} !w-auto`}>
              <option value={7}>7 dias</option>
              <option value={30}>30 dias</option>
              <option value={90}>90 dias</option>
              <option value={0}>Sem prazo</option>
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setForm(null)} className="cursor-pointer rounded-xl border border-white/10 px-4 py-2 text-xs text-gray-400">Cancelar</button>
            <button type="submit" className={primary}>Criar</button>
          </div>
        </form>
      )}

      {list === null && <p className="text-xs text-gray-500">Carregando...</p>}
      {list?.length === 0 && !error && (
        <p className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-xs text-gray-500">Nenhuma entrega ainda.</p>
      )}

      <ul className="space-y-3">
        {list?.map((d) => {
          const expired = d.expiresAt && new Date(d.expiresAt).getTime() < Date.now();
          return (
            <li key={d.id} className="space-y-3 rounded-2xl border border-white/5 bg-dark-card p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="truncate text-[13px] font-semibold text-white">{d.title}</p>
                  <p className="text-xs text-gray-500">
                    {d.clientName && `${d.clientName} · `}
                    {d.expiresAt ? (expired ? "vencida" : `até ${day(d.expiresAt)}`) : "sem prazo"} ·{" "}
                    {d.firstDownloadedAt ? <span className="text-green-400">baixada em {day(d.firstDownloadedAt)} ({d.downloads}x)</span> : "ainda não baixada"}
                  </p>
                </div>
                {expired && (
                  <button onClick={() => call({ action: "renew", id: d.id, days: 30 }).then(load)} className="cursor-pointer text-xs text-primary hover:underline">Renovar 30 dias</button>
                )}
                <div className="flex gap-1.5">
                  <label className={iconButton} title="Enviar arquivos">
                    <Upload className="h-4 w-4" />
                    <input type="file" multiple className="hidden" disabled={sending !== null} onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ""; if (files.length) upload(d, files); }} />
                  </label>
                  <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Seus arquivos da Moldra Films: ${linkOf(d)}`)}`, "_blank", "noopener")} className={iconButton} title="Enviar no WhatsApp"><MessageCircle className="h-4 w-4" /></button>
                  <button onClick={() => navigator.clipboard.writeText(linkOf(d)).then(() => { setCopied(d.id); setTimeout(() => setCopied(""), 2000); })} className={iconButton} title="Copiar link">
                    {copied === d.id ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
                  </button>
                  <button onClick={() => window.open(linkOf(d), "_blank", "noopener")} className={iconButton} title="Abrir como o cliente vê"><ExternalLink className="h-4 w-4" /></button>
                  <button onClick={() => remove(d)} className={iconButton} title="Excluir"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              {sending?.id === d.id && <p className="text-xs text-primary">{sending.text}. Não feche esta página.</p>}
              {d.files.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {d.files.map((f) => (
                    <li key={f.id} className="flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-gray-400">
                      {f.name}
                      <button onClick={() => removeFile(d, f)} aria-label={`Excluir ${f.name}`} className="cursor-pointer hover:text-red-400"><X className="h-3 w-3" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
