/** What a client did on a project since the last save, as notices for the team. */
export function clientActivity(
  before: { name?: string | null; status?: string | null; comments?: { id: number }[] | null },
  after: { status?: string; comments?: { id: number; text?: string; timestamp?: string }[] }
) {
  const notices: { title: string; description: string; type: "approval" | "task" }[] = [];
  const known = new Set((before.comments || []).map((c) => c.id));

  for (const comment of after.comments || []) {
    if (known.has(comment.id)) continue;
    const text = String(comment.text || "");
    notices.push({
      title: "Cliente comentou em um corte",
      description: `${before.name} (${comment.timestamp || "00:00"}): "${text.slice(0, 80)}${text.length > 80 ? "..." : ""}"`,
      type: "task",
    });
  }

  if (after.status === "Concluído" && before.status !== "Concluído") {
    notices.push({ title: "Cliente aprovou o corte", description: `${before.name} foi aprovado pelo cliente.`, type: "approval" });
  }

  return notices;
}
