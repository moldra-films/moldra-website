/** Rules shared by the admin screen, the server and the client's page. No imports: easy to test. */

export interface ProposalItem {
  description: string;
  qty: number;
  price: number;
}

export interface Proposal {
  id: string;
  token: string;
  status: "draft" | "sent" | "approved" | "declined";
  leadId: number | null;
  clientName: string;
  company: string;
  email: string;
  whatsapp: string;
  title: string;
  serviceType: string;
  items: ProposalItem[];
  discount: number;
  entryPercent: number;
  deliveryDays: number;
  shootDate: string;
  validUntil: string;
  notes: string;
  contractText: string;
  createdAt?: string;
  approvedAt?: string | null;
  approvedName?: string | null;
  approvedDocument?: string | null;
}

const COLUMNS: Record<string, string> = {
  id: "id", token: "token", status: "status", leadId: "lead_id", clientName: "client_name", company: "company",
  email: "email", whatsapp: "whatsapp", title: "title", serviceType: "service_type", items: "items",
  discount: "discount", entryPercent: "entry_percent", deliveryDays: "delivery_days", shootDate: "shoot_date",
  validUntil: "valid_until", notes: "notes", contractText: "contract_text", createdAt: "created_at",
  approvedAt: "approved_at", approvedName: "approved_name", approvedDocument: "approved_document",
};

export function fromRow(row: Record<string, any>): Proposal {
  const out: Record<string, any> = {};
  for (const [key, column] of Object.entries(COLUMNS)) out[key] = row[column];
  out.items = Array.isArray(row.items) ? row.items : [];
  out.discount = Number(row.discount) || 0;
  out.entryPercent = Number(row.entry_percent) || 0;
  return out as Proposal;
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const amount = (value: unknown, max: number) => Math.min(Math.max(Number(value) || 0, 0), max);

/** Only the fields the team may edit, cleaned. Status and approval data are never taken from here. */
export function editableRow(body: any) {
  return {
    lead_id: Number(body?.leadId) || null,
    client_name: text(body?.clientName, 120),
    company: text(body?.company, 120),
    email: text(body?.email, 160),
    whatsapp: text(body?.whatsapp, 40),
    title: text(body?.title, 160),
    service_type: text(body?.serviceType, 80),
    items: (Array.isArray(body?.items) ? body.items : [])
      .slice(0, 60)
      .map((i: any) => ({ description: text(i?.description, 300), qty: amount(i?.qty, 10000), price: amount(i?.price, 1e8) }))
      .filter((i: ProposalItem) => i.description),
    discount: amount(body?.discount, 1e8),
    entry_percent: amount(body?.entryPercent, 100),
    delivery_days: Math.round(amount(body?.deliveryDays, 1000)),
    shoot_date: text(body?.shootDate, 10),
    valid_until: text(body?.validUntil, 10),
    notes: text(body?.notes, 4000),
    contract_text: text(body?.contractText, 20000),
  };
}

const cents = (value: number) => Math.round(value * 100) / 100;

export function totals(p: Pick<Proposal, "items" | "discount" | "entryPercent">) {
  const subtotal = cents(p.items.reduce((sum, i) => sum + (Number(i.qty) || 0) * (Number(i.price) || 0), 0));
  const total = cents(Math.max(subtotal - (Number(p.discount) || 0), 0));
  const entry = cents((total * (Number(p.entryPercent) || 0)) / 100);
  return { subtotal, total, entry, balance: cents(total - entry) };
}

export const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const brDate = (value: string) => (value ? value.slice(0, 10).split("-").reverse().join("/") : "a combinar");
export const isExpired = (p: Pick<Proposal, "validUntil">, today: string) => !!p.validUntil && p.validUntil < today;

export const DEFAULT_CONTRACT = `CONTRATO DE PRESTAÇÃO DE SERVIÇOS AUDIOVISUAIS

CONTRATADA: Moldra Films, representada por Natália Pereira Camurça, CNPJ 65.201.797/0001-30, com sede em Manaus/AM.
CONTRATANTE: {cliente}, CPF/CNPJ {documento}.

1. OBJETO
Prestação do serviço "{projeto}", conforme os itens descritos na proposta, que integra este contrato.

2. VALOR E PAGAMENTO
Valor total de {total}: {entrada} na aprovação e {saldo} na entrega.

3. PRAZO
Gravação em {gravacao}. Entrega em até {prazo} dias após a gravação.

4. REVISÕES
Estão incluídas 2 rodadas de ajustes. Alterações além disso, ou mudanças no escopo, são orçadas à parte.

5. CANCELAMENTO E REMARCAÇÃO
A remarcação deve ser avisada com pelo menos 48 horas de antecedência. Em caso de cancelamento pelo CONTRATANTE, o valor de entrada não é devolvido, pois remunera a reserva da data e a preparação.

6. DIREITOS AUTORAIS E DE IMAGEM
A entrega do material final e o direito de uso pelo CONTRATANTE ocorrem após o pagamento integral. O CONTRATANTE é responsável por obter a autorização de imagem das pessoas que indicar para aparecer. A CONTRATADA pode exibir o trabalho em seu portfólio, salvo pedido em contrário por escrito.

7. FORO
Fica eleito o foro da comarca de Manaus/AM.`;

export function fillContract(p: Proposal, document = p.approvedDocument || "") {
  const t = totals(p);
  const values: Record<string, string> = {
    cliente: p.company ? `${p.company} (${p.clientName})` : p.clientName,
    documento: document || "informado na aprovação",
    projeto: p.title,
    total: brl(t.total),
    entrada: brl(t.entry),
    saldo: brl(t.balance),
    gravacao: p.shootDate ? brDate(p.shootDate) : "data a combinar",
    prazo: String(p.deliveryDays),
  };
  return p.contractText.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
}

const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Database rows created when a client approves. `stamp` is Date.now(). */
export function approvalRows(p: Proposal, today: string, stamp: number) {
  const t = totals(p);
  const customer = p.company || p.clientName;
  const delivery = addDays(p.shootDate || today, p.deliveryDays);
  // Transaction ids must stay inside the range the finance screens accept
  const small = stamp % 2_000_000_000;
  const payment = (id: number, value: number, date: string, label: string) => ({
    id, type: "Receita", category: "Projetos", value, date, description: `${label} - ${p.title}`, status: "Pendente", customer,
  });
  return {
    project: {
      id: stamp, name: p.title, client_name: customer, service_type: p.serviceType, date_shoot: p.shootDate,
      date_delivery: delivery, budget: t.total, status: "Briefing", shot_list: [], crew: [],
      checklist: ["Receber a entrada", "Alinhar o briefing"], location: "A definir", references: p.notes,
      comments: [], version: "v1",
    },
    transactions: [
      ...(t.entry > 0 ? [payment(small, t.entry, today, "Entrada")] : []),
      ...(t.balance > 0 ? [payment(small + 1, t.balance, delivery, "Saldo")] : []),
    ],
    client: {
      id: stamp, name: p.clientName, company: customer, cnpj: p.approvedDocument || "", email: p.email,
      whatsapp: p.whatsapp, address: "", projects_count: 1, total_value: t.total, responsible: "", notes: "",
    },
    notification: {
      id: stamp, title: "Proposta aprovada", description: `${customer} aprovou "${p.title}" (${brl(t.total)}).`,
      time: brDate(today), unread: true, type: "approval",
    },
  };
}
