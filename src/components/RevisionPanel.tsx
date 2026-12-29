"use client";

import { useCallback, useEffect, useState } from "react";
import type { Project } from "@/context/AdminContext";
import { rounds, Version } from "@/lib/revisions";

const day = (date: string) => new Date(date).toLocaleDateString("pt-BR");

/** Rounds of changes and version history, for the team and for the client. */
export default function RevisionPanel({ project, isAdmin = false }: { project: Project; isAdmin?: boolean }) {
  const [history, setHistory] = useState<{ versions: Version[]; limit: number; current: number } | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/project-versions?projectId=${project.id}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok) setHistory(data);
    else setError(data.error || "Não foi possível carregar o histórico.");
  }, [project.id]);

  useEffect(() => {
    load();
  }, [load]);

  const send = async (body: object) => {
    setSending(true);
    setError("");
    const res = await fetch("/api/project-versions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: project.id, ...body }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) setError(data.error || "Não foi possível salvar.");
    await load();
    setSending(false);
  };

  if (!history) return error ? <p className="text-xs text-red-400">{error}</p> : null;

  const { versions, limit, current } = history;
  const count = rounds(versions, limit);
  const onScreen = versions.find((v) => v.number === current);
  const commentsOf = (number: number) => project.comments.filter((c) => c.version === `v${number}`).length;

  const requestChanges = () => {
    const warning = count.left === 0 ? `As ${limit} rodadas incluídas já foram usadas. Este ajuste é extra e pode ser cobrado. ` : "";
    if (window.confirm(`${warning}Enviar o pedido de ajustes da versão v${current}? Deixe todos os comentários antes de enviar.`)) {
      send({ action: "request-changes" });
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-white/5 bg-dark-card p-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-gray-400">
          Rodadas de ajuste:{" "}
          <b className={count.extra ? "text-red-400" : "text-white"}>
            {count.used} de {limit}
          </b>
          {count.extra > 0 && <span className="text-red-400"> ({count.extra} extra)</span>}
        </p>
        {isAdmin && (
          <label className="flex items-center gap-2 text-gray-500">
            Incluídas
            <input
              key={limit}
              type="number"
              min="0"
              max="20"
              defaultValue={limit}
              onBlur={(e) => Number(e.target.value) !== limit && send({ action: "limit", limit: Number(e.target.value) })}
              className="w-16 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white"
            />
          </label>
        )}
      </div>

      {onScreen && !onScreen.changesRequestedAt && project.status !== "Concluído" && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={requestChanges}
            disabled={sending || (!isAdmin && commentsOf(current) === 0)}
            className="cursor-pointer rounded-xl border border-primary/30 px-4 py-2 font-semibold text-primary disabled:cursor-default disabled:opacity-40"
          >
            {isAdmin ? "Registrar pedido de ajustes" : "Enviar pedido de ajustes"}
          </button>
          {!isAdmin && commentsOf(current) === 0 && <span className="text-gray-500">Comente no vídeo o que mudar e depois envie.</span>}
        </div>
      )}
      {onScreen?.changesRequestedAt && <p className="text-primary">Ajustes pedidos em {day(onScreen.changesRequestedAt)}. Aguardando a próxima versão.</p>}
      {error && <p className="text-red-400">{error}</p>}

      {versions.length > 0 && (
        <ul className="divide-y divide-white/5">
          {[...versions].reverse().map((v) => (
            <li key={v.number} className="flex flex-wrap items-baseline gap-x-3 py-2">
              <b className="text-white">v{v.number}</b>
              <span className="text-gray-500">
                {[v.createdAt && day(v.createdAt), commentsOf(v.number) && `${commentsOf(v.number)} comentário(s)`, v.changesRequestedAt && "ajustes pedidos"]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              {v.number === current ? (
                <span className="text-green-400">atual</span>
              ) : (
                <a href={v.videoUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">assistir</a>
              )}
              {v.note && <p className="w-full text-gray-400">{v.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
