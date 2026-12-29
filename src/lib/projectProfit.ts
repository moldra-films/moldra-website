export const COST_CATEGORIES = [
  "Cachê e equipe",
  "Locação de equipamento",
  "Locação de espaço",
  "Transporte",
  "Alimentação",
  "Edição e pós",
  "Impostos e taxas",
  "Outros",
];

export interface ProjectCost {
  id: number;
  projectId: number;
  category: string;
  description: string;
  value: number;
  date: string;
  paid: boolean;
}

/** What is left of the project's value after its costs. No margin without a value. */
export function profitOf(value: number, costs: { value: number }[]) {
  const spent = Math.round(costs.reduce((sum, c) => sum + c.value, 0) * 100) / 100;
  const profit = Math.round((value - spent) * 100) / 100;
  return { spent, profit, margin: value > 0 ? Math.round((profit / value) * 100) : null };
}

/** Checks and cleans a new cost. Returns null when something essential is missing. */
export function newCost(body: any) {
  const projectId = Number(body?.projectId);
  const value = Math.round(Number(body?.value) * 100) / 100;
  const date = String(body?.date || "");
  if (!Number.isSafeInteger(projectId) || projectId <= 0 || !(value > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const category = COST_CATEGORIES.includes(body?.category) ? (body.category as string) : "Outros";
  return {
    project_id: projectId,
    type: "Despesa",
    category,
    value,
    date,
    description: String(body?.description || "").trim().slice(0, 200) || category,
    status: body?.paid ? "Pago" : "Pendente",
    customer: String(body?.supplier || "").trim().slice(0, 200) || "Nenhum",
  };
}
