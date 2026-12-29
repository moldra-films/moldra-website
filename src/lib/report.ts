/** Numbers of one month ("2027-01"). */
interface Money {
  type?: string;
  status?: string;
  value: number;
  date: string;
}

const inMonth = (date: unknown, month: string) => String(date || "").startsWith(month);
const sum = (list: { value: number }[]) => Math.round(list.reduce((s, i) => s + (Number(i.value) || 0), 0) * 100) / 100;

export function cashOf(transactions: Money[], month: string) {
  const paid = transactions.filter((t) => inMonth(t.date, month) && (t.status === "Pago" || t.status === "Recebido"));
  const received = sum(paid.filter((t) => t.type === "Receita" || t.type === "Entrada"));
  const spent = sum(paid.filter((t) => t.type === "Despesa" || t.type === "Saída"));
  return { received, spent, result: Math.round((received - spent) * 100) / 100 };
}

interface ProposalLike {
  status: string;
  total: number;
  createdAt?: string;
  approvedAt?: string | null;
}

export function salesOf(proposals: ProposalLike[], month: string) {
  const sent = proposals.filter((p) => p.status !== "draft" && inMonth(p.createdAt, month));
  const approved = proposals.filter((p) => p.status === "approved" && inMonth(p.approvedAt, month));
  const declined = sent.filter((p) => p.status === "declined").length;
  const closedOfSent = sent.filter((p) => p.status === "approved").length;
  return {
    sent: sent.length,
    approved: approved.length,
    approvedValue: sum(approved.map((p) => ({ value: p.total }))),
    declined,
    // Share of the proposals sent in the month that were approved
    rate: sent.length ? Math.round((closedOfSent / sent.length) * 100) : null,
  };
}

/** Counts by label, biggest first. */
export function countBy(values: (string | undefined | null)[], empty = "Não informado") {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v || empty, (counts.get(v || empty) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

export function totalBy(items: { category: string; value: number; date: string }[], month: string) {
  const totals = new Map<string, number>();
  for (const i of items.filter((i) => inMonth(i.date, month))) totals.set(i.category, (totals.get(i.category) || 0) + i.value);
  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}
