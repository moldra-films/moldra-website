"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Plus, Trash2, UploadCloud, X } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";

interface Gallery {
  id: string;
  name: string;
  token: string;
  active: boolean;
  expiresAt: string | null;
  photos: { id: string; name: string; size: number; thumbUrl: string }[];
}

const VALIDITY = [
  { days: 7, label: "7 dias" },
  { days: 30, label: "30 dias" },
  { days: 90, label: "90 dias" },
  { days: 0, label: "Sem validade" },
];

async function api(url: string, method = "GET", body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data;
}

/** Small copy for the grid; the original file is uploaded untouched. */
async function thumbnail(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Falha na miniatura"))), "image/jpeg", 0.8)
  );
}

async function put(url: string, body: Blob, type: string) {
  const res = await fetch(url, { method: "PUT", headers: { "Content-Type": type }, body });
  if (!res.ok) throw new Error("Falha no envio do arquivo");
}

const button = "flex items-center justify-center gap-1.5 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider cursor-pointer hover:border-primary/40 disabled:opacity-50";
const field = "rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white";

export default function PrivateGalleriesTab() {
  const { confirmModal } = useAdmin();
  const [galleries, setGalleries] = useState<Gallery[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [days, setDays] = useState(30);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const selected = galleries.find((g) => g.id === selectedId);

  const load = useCallback(async () => {
    try {
      setGalleries(await api("/api/private-galleries"));
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setError("");
    try {
      await action();
    } catch (err: any) {
      setError(err.message);
    }
    await load();
  };

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    run(async () => {
      const created = await api("/api/private-galleries", "POST", { name, days });
      setSelectedId(created.id);
      setName("");
    });
  };

  const upload = async (galleryId: string, files: File[]) => {
    setError("");
    const failed: string[] = [];
    // One at a time: each photo rewrites the gallery's list.
    for (const [index, file] of files.entries()) {
      setProgress(`Enviando ${index + 1} de ${files.length}...`);
      try {
        const small = await thumbnail(file);
        const slot = await api("/api/private-galleries/photos", "POST", { galleryId, type: file.type });
        await put(slot.uploadUrl, file, file.type);
        await put(slot.thumbUploadUrl, small, "image/jpeg");
        await api("/api/private-galleries/photos", "PUT", {
          galleryId,
          id: slot.id,
          key: slot.key,
          thumbKey: slot.thumbKey,
          name: file.name,
          size: file.size,
        });
      } catch (err: any) {
        failed.push(`${file.name} (${err.message})`);
      }
    }
    setProgress("");
    if (failed.length) setError(`Não enviadas: ${failed.join(", ")}`);
    await load();
  };

  const copyLink = async (token: string) => {
    const link = `${window.location.origin}/galeria/${token}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copie o link:", link);
    }
  };

  const status = (g: Gallery) => {
    if (!g.active) return "Link desativado";
    if (!g.expiresAt) return "Sem validade";
    const date = new Date(g.expiresAt);
    return `${date.getTime() > Date.now() ? "Válido até" : "Expirou em"} ${date.toLocaleDateString("pt-BR")}`;
  };

  return (
    <div className="p-6 md:p-8 space-y-6">
      <p className="text-xs text-gray-500">
        Entregas gratuitas por link. Não aparecem na página Eventos, e as fotos ficam no tamanho original.
      </p>

      <form onSubmit={create} className="flex flex-col gap-3 sm:flex-row">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome (ex.: Ensaio da família Silva)" className={`${field} flex-1`} />
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={field} aria-label="Validade do link">
          {VALIDITY.map((v) => (
            <option key={v.days} value={v.days}>{v.label}</option>
          ))}
        </select>
        <button type="submit" className={`${button} bg-primary text-black`}>
          <Plus className="h-4 w-4" /> Nova galeria
        </button>
      </form>

      {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{error}</p>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          {galleries.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedId(g.id)}
              className={`w-full rounded-2xl border p-4 text-left cursor-pointer ${g.id === selectedId ? "border-primary bg-primary/5" : "border-white/5 bg-dark-card"}`}
            >
              <span className="block text-sm font-bold text-white">{g.name}</span>
              <span className="text-[11px] text-gray-500">{g.photos.length} fotos · {status(g)}</span>
            </button>
          ))}
          {galleries.length === 0 && <p className="text-xs text-gray-500">Nenhuma galeria privada ainda.</p>}
        </div>

        {selected && (
          <div className="space-y-5 rounded-2xl border border-white/5 bg-dark-card p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => copyLink(selected.token)} className={`${button} bg-primary text-black`}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copiado" : "Copiar link"}
              </button>
              <button type="button" onClick={() => run(() => api("/api/private-galleries", "PATCH", { id: selected.id, active: !selected.active }))} className={button}>
                {selected.active ? "Desativar link" : "Reativar link"}
              </button>
              <select
                value=""
                onChange={(e) => e.target.value !== "" && run(() => api("/api/private-galleries", "PATCH", { id: selected.id, days: Number(e.target.value) }))}
                className={field}
                aria-label="Mudar validade"
              >
                <option value="">Mudar validade...</option>
                {VALIDITY.map((v) => (
                  <option key={v.days} value={v.days}>{v.days ? `${v.label} a partir de hoje` : v.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  confirmModal({
                    title: "Excluir galeria privada",
                    message: `Excluir "${selected.name}" e apagar definitivamente as ${selected.photos.length} fotos?`,
                    confirmText: "Excluir",
                    variant: "danger",
                    onConfirm: () => {
                      run(() => api(`/api/private-galleries?id=${selected.id}`, "DELETE"));
                      setSelectedId(null);
                    },
                  })
                }
                className={`${button} text-red-300`}
              >
                <Trash2 className="h-4 w-4" /> Excluir
              </button>
            </div>

            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-gray-400">
              <UploadCloud className="h-7 w-7 text-primary" />
              {progress || "Clique para escolher as fotos (JPG, PNG ou WEBP)"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                hidden
                disabled={!!progress}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = "";
                  if (files.length) upload(selected.id, files);
                }}
              />
            </label>

            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {selected.photos.map((p) => (
                <div key={p.id} className="relative aspect-square overflow-hidden rounded-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.thumbUrl} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    aria-label={`Remover ${p.name}`}
                    onClick={() =>
                      confirmModal({
                        title: "Remover foto",
                        message: `Apagar "${p.name}" desta galeria?`,
                        confirmText: "Remover",
                        variant: "danger",
                        onConfirm: () => {
                          run(() => api(`/api/private-galleries/photos?galleryId=${selected.id}&id=${p.id}`, "DELETE"));
                        },
                      })
                    }
                    className="absolute right-1 top-1 rounded-lg bg-black/75 p-1.5 text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
