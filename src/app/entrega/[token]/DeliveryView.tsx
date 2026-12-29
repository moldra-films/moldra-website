"use client";

import { useEffect, useState } from "react";
import "../../proposta/[token]/proposta.css";

interface Delivery {
  title: string;
  clientName: string;
  message: string;
  expiresAt: string | null;
  files: { id: string; name: string; size: number }[];
}

const size = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(0.1, bytes / 1e6).toFixed(1)} MB`);

export default function DeliveryView({ token }: { token: string }) {
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/entrega/${token}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok) setDelivery(data);
        else setError(data.error || "Não foi possível abrir.");
      })
      .catch(() => setError("Sem conexão. Tente de novo."));
  }, [token]);

  if (!delivery) return <main className="proposta"><p className="folha">{error || "Carregando..."}</p></main>;

  return (
    <main className="proposta">
      <article className="folha">
        <header>
          <div>
            <strong className="marca">Moldra Films</strong>
            <p className="fraco">Entrega final</p>
          </div>
        </header>
        <h1>{delivery.title}</h1>
        {delivery.clientName && <p className="fraco">Para {delivery.clientName}</p>}
        {delivery.message && <p className="texto">{delivery.message}</p>}
        {delivery.expiresAt && (
          <p className="aviso">Baixe até {new Date(delivery.expiresAt).toLocaleDateString("pt-BR")}. Depois disso o link deixa de funcionar.</p>
        )}
        {delivery.files.length === 0 ? (
          <p className="texto">Os arquivos ainda estão sendo enviados. Volte daqui a pouco.</p>
        ) : (
          <table>
            <tbody>
              {delivery.files.map((file) => (
                <tr key={file.id}>
                  <td>{file.name}<br /><span className="fraco">{size(file.size)}</span></td>
                  <td><a className="link" href={`/api/entrega/${token}/${file.id}`}>Baixar</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </article>
    </main>
  );
}
