"use client";

import { useCallback, useEffect, useState } from "react";
import { CallSheet, mapLink, replyOf, whatsappLink } from "@/lib/callSheets";
import "../../proposta/[token]/proposta.css";

export default function CallSheetView({ token }: { token: string }) {
  const [sheet, setSheet] = useState<CallSheet | null>(null);
  const [error, setError] = useState("");

  const [sending, setSending] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/ordem/${token}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setSheet(data);
      else setError(data.error || "Não foi possível abrir.");
    } catch {
      setError("Sem conexão. Tente de novo.");
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const answer = async (name: string, value: "yes" | "no") => {
    setSending(name);
    setError("");
    try {
      const res = await fetch(`/api/ordem/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, answer: value }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || "Não foi possível responder.");
      await load();
    } catch {
      setError("Sem conexão. Tente de novo.");
    }
    setSending("");
  };

  if (!sheet) return <main className="proposta"><p className="folha">{error || "Carregando..."}</p></main>;

  const date = new Date(`${sheet.shootDate}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

  return (
    <main className="proposta">
      <article className="folha">
        <header>
          <div>
            <strong className="marca">Moldra Films</strong>
            <p className="fraco">Ordem do dia</p>
          </div>
          <button className="imprimir" onClick={() => window.print()}>Baixar PDF</button>
        </header>

        <h1>{sheet.title}</h1>
        <p className="fraco">{[sheet.clientName, date].filter(Boolean).join(" · ")}</p>

        <p className="aviso">
          <strong>Chegada: {sheet.callTime || "a combinar"}</strong>
          {sheet.wrapTime && ` · Previsão de término: ${sheet.wrapTime}`}
        </p>

        {sheet.address && (
          <>
            <h2>Local</h2>
            <p className="texto">{sheet.address}</p>
            <a className="link" href={mapLink(sheet.address)} target="_blank" rel="noopener noreferrer">Abrir no mapa</a>
          </>
        )}
        {sheet.contact && (
          <>
            <h2>Contato no local</h2>
            <p className="texto">{sheet.contact}</p>
          </>
        )}

        {sheet.schedule.length > 0 && (
          <>
            <h2>Programação</h2>
            <table>
              <tbody>
                {sheet.schedule.map((line, i) => (
                  <tr key={i}><td>{line.activity}</td><td>{line.time}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {sheet.crew.length > 0 && (
          <>
            <h2>Equipe</h2>
            <p className="fraco">Toque em Confirmo ao lado do seu nome.</p>
            {error && <p className="erro">{error}</p>}
            <table>
              <tbody>
                {sheet.crew.map((person, i) => (
                  <tr key={i}>
                    <td>
                      <strong>{person.name}</strong>
                      {person.role && <span className="fraco"> · {person.role}</span>}
                      {whatsappLink(person.phone) && (
                        <>
                          <br />
                          <a className="link" href={whatsappLink(person.phone)} target="_blank" rel="noopener noreferrer">{person.phone}</a>
                        </>
                      )}
                      <div className="resposta">
                        {(["yes", "no"] as const).map((value) => (
                          <button
                            key={value}
                            className={replyOf(sheet, person) === value ? value : ""}
                            aria-pressed={replyOf(sheet, person) === value}
                            disabled={sending !== ""}
                            onClick={() => answer(person.name, value)}
                          >
                            {value === "yes" ? "Confirmo" : "Não vou"}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td>{person.time || sheet.callTime}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {sheet.equipment.length > 0 && (
          <>
            <h2>Equipamentos</h2>
            <ul>{sheet.equipment.map((item, i) => <li key={i}>{item}</li>)}</ul>
          </>
        )}

        {sheet.notes && (
          <>
            <h2>Observações</h2>
            <p className="texto">{sheet.notes}</p>
          </>
        )}
      </article>
    </main>
  );
}
