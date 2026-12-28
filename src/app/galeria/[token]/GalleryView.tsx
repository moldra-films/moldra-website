"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";

interface Photo {
  id: string;
  name: string;
  thumbUrl: string;
  viewUrl: string;
  downloadUrl: string;
}

interface Gallery {
  name: string;
  expiresAt: string | null;
  photos: Photo[];
}

function download(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export default function GalleryView({ token }: { token: string }) {
  const [gallery, setGallery] = useState<Gallery | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [saving, setSaving] = useState("");

  useEffect(() => {
    fetch(`/api/galeria/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setGallery(data);
      })
      .catch((err) => setError(err.message || "Não foi possível abrir a galeria."));
  }, [token]);

  const count = gallery?.photos.length || 0;

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % count));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + count) % count));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, count]);

  const downloadAll = async () => {
    if (!gallery) return;
    for (const [i, photo] of gallery.photos.entries()) {
      setSaving(`Baixando ${i + 1} de ${count}...`);
      download(photo.downloadUrl);
      // Browsers drop downloads that start all at once.
      await new Promise((resolve) => setTimeout(resolve, 900));
    }
    setSaving("");
  };

  const current = open === null ? null : gallery?.photos[open];
  const step = (by: number) => setOpen((i) => (i === null ? i : (i + by + count) % count));
  const round = "rounded-full bg-white/10 p-3 text-white cursor-pointer";

  return (
    <main className="min-h-screen bg-dark-bg px-4 py-10 text-white sm:px-8">
      <div className="mx-auto max-w-6xl space-y-10">
        <Image src="/logo.png" alt="Moldra Films" width={120} height={34} className="mx-auto h-8 w-auto object-contain" />

        {error && <p className="py-24 text-center text-gray-400">{error}</p>}
        {!error && !gallery && <p className="py-24 text-center text-gray-500">Abrindo sua galeria...</p>}

        {gallery && (
          <>
            <header className="space-y-4 text-center">
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">{gallery.name}</h1>
              <p className="text-sm text-gray-400">
                {count} {count === 1 ? "foto" : "fotos"} em alta resolução
                {gallery.expiresAt && ` · disponíveis até ${new Date(gallery.expiresAt).toLocaleDateString("pt-BR")}`}
              </p>
              {count > 1 && (
                <button type="button" onClick={downloadAll} disabled={!!saving} className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3.5 text-sm font-semibold text-black cursor-pointer disabled:opacity-60">
                  <Download className="h-4 w-4" /> {saving || "Baixar todas"}
                </button>
              )}
              {count > 1 && <p className="text-xs text-gray-500">Se o navegador perguntar, permita baixar vários arquivos. No iPhone, baixe uma por uma.</p>}
            </header>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {gallery.photos.map((photo, i) => (
                <button key={photo.id} type="button" onClick={() => setOpen(i)} className="aspect-square overflow-hidden rounded-2xl cursor-pointer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.thumbUrl} alt={photo.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" />
                </button>
              ))}
            </div>
            {count === 0 && <p className="text-center text-gray-500">As fotos ainda estão sendo preparadas.</p>}
          </>
        )}
      </div>

      {current && (
        <div role="dialog" aria-modal="true" aria-label={current.name} className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-black/95 p-4">
          <button type="button" onClick={() => setOpen(null)} aria-label="Fechar" className={`${round} absolute right-4 top-4`}>
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.viewUrl} alt={current.name} className="max-h-[75vh] max-w-full object-contain" />
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => step(-1)} aria-label="Foto anterior" className={round}><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" onClick={() => download(current.downloadUrl)} className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-semibold text-black cursor-pointer">
              <Download className="h-4 w-4" /> Baixar
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Próxima foto" className={round}><ChevronRight className="h-5 w-5" /></button>
          </div>
        </div>
      )}
    </main>
  );
}
