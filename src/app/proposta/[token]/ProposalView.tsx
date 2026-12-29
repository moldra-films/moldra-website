"use client";

import { useCallback, useEffect, useState } from "react";
import { brl, brDate, fillContract, Proposal, totals } from "@/lib/proposals";
import "./proposta.css";

type Shown = Proposal & { expired?: boolean };

export default function ProposalView({ token }: { token: string }) {
  const [proposal, setProposal] = useState<Shown | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [document, setDocument] = useState("");
  const [accept, setAccept] = useState(false);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/proposta/${token}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok) setProposal(data);
    else setError(data.error || "Não foi possível abrir a proposta.");
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const answer = async (body: object) => {
    setSending(true);
    setError("");
    const res = await fetch(`/api/proposta/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok) setError(data.error || "Não foi possível registrar a resposta.");
    load();
  };

  if (!proposal) return <main className="proposta"><p className="folha">{error || "Carregando..."}</p></main>;

  const t = totals(proposal);
  return (
    <main className="proposta">
      <article className="folha">
        <header>
          <div>
            <strong className="marca">Moldra Films</strong>
            <p className="fraco">Produção audiovisual</p>
          </div>
          <button className="imprimir" onClick={() => window.print()}>Baixar PDF</button>
        </header>

        <h1>{proposal.title}</h1>
        <p className="fraco">
          Para {proposal.company || proposal.clientName} · válida até {brDate(proposal.validUntil)}
        </p>

        <table>
          <thead><tr><th>Item</th><th>Qtd.</th><th>Valor</th></tr></thead>
          <tbody>
            {proposal.items.map((item, i) => (
              <tr key={i}><td>{item.description}</td><td>{item.qty}</td><td>{brl(item.qty * item.price)}</td></tr>
            ))}
          </tbody>
          <tfoot>
            {proposal.discount > 0 && <tr><td colSpan={2}>Desconto</td><td>- {brl(proposal.discount)}</td></tr>}
            <tr className="total"><td colSpan={2}>Total</td><td>{brl(t.total)}</td></tr>
          </tfoot>
        </table>

        <ul>
          <li>Entrada de {brl(t.entry)} na aprovação e {brl(t.balance)} na entrega.</li>
          <li>Gravação: {proposal.shootDate ? brDate(proposal.shootDate) : "data a combinar"}.</li>
          <li>Entrega em até {proposal.deliveryDays} dias após a gravação.</li>
        </ul>
        {proposal.notes && <p className="texto">{proposal.notes}</p>}

        <h2>Contrato</h2>
        <p className="texto contrato">{fillContract(proposal)}</p>

        {proposal.status === "approved" && (
          <p className="aviso ok">
            Proposta e contrato aceitos por {proposal.approvedName} ({proposal.approvedDocument}) em {brDate(proposal.approvedAt || "")}. Obrigado!
          </p>
        )}
        {proposal.status === "declined" && <p className="aviso">Esta proposta foi recusada. Fale com a gente se quiser uma nova.</p>}
        {proposal.expired && <p className="aviso">Esta proposta venceu. Peça uma nova para a nossa equipe.</p>}

        {proposal.status === "sent" && !proposal.expired && (
          <form
            className="aceite"
            onSubmit={(e) => {
              e.preventDefault();
              answer({ action: "approve", name, document, accept });
            }}
          >
            <h2>Aprovar</h2>
            <input required placeholder="Seu nome completo" value={name} onChange={(e) => setName(e.target.value)} />
            <input required placeholder="CPF ou CNPJ" inputMode="numeric" value={document} onChange={(e) => setDocument(e.target.value)} />
            <label>
              <input type="checkbox" required checked={accept} onChange={(e) => setAccept(e.target.checked)} />
              <span>Li e aceito a proposta e o contrato acima.</span>
            </label>
            {error && <p className="erro">{error}</p>}
            <button type="submit" disabled={sending}>{sending ? "Enviando..." : "Aprovar proposta"}</button>
            <button
              type="button"
              className="recusar"
              disabled={sending}
              onClick={() => window.confirm("Recusar esta proposta?") && answer({ action: "decline" })}
            >
              Não vou aprovar
            </button>
          </form>
        )}
      </article>
    </main>
  );
}
