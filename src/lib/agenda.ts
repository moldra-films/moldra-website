/** Who and what is booked twice on the same day, from projects and call sheets. */
export interface Conflict {
  date: string;
  name: string;
  kind: "Pessoa" | "Equipamento";
  jobs: string[];
}

interface ProjectLike {
  id: number;
  name: string;
  dateShoot?: string;
  crew?: string[];
  status?: string;
}

interface SheetLike {
  id?: string;
  projectId?: number | null;
  title: string;
  shootDate: string;
  crew: { name: string }[];
  equipment: string[];
}

// "Natália Camurça (Diretora)" and "natália camurça" are the same person
const key = (name: string) => name.replace(/\(.*?\)/g, "").trim().toLowerCase();

export function agendaConflicts(projects: ProjectLike[], sheets: SheetLike[], from = ""): Conflict[] {
  const booked = new Map<string, { date: string; name: string; kind: Conflict["kind"]; jobs: Map<string, string> }>();
  const book = (date: string, kind: Conflict["kind"], name: string, job: string, title: string) => {
    const id = key(name);
    if (!date || date < from || !id) return;
    const slot = `${date}|${kind}|${id}`;
    const entry = booked.get(slot) || { date, kind, name: name.replace(/\(.*?\)/g, "").trim(), jobs: new Map() };
    entry.jobs.set(job, title);
    booked.set(slot, entry);
  };

  // A call sheet made from a project is the same job as the project
  for (const p of projects) {
    if (p.status === "Concluído") continue;
    for (const person of p.crew || []) book(String(p.dateShoot || "").slice(0, 10), "Pessoa", person, `p${p.id}`, p.name);
  }
  for (const s of sheets) {
    const job = s.projectId ? `p${s.projectId}` : `s${s.id || "new"}`;
    for (const c of s.crew) book(s.shootDate, "Pessoa", c.name, job, s.title);
    for (const e of s.equipment) book(s.shootDate, "Equipamento", e, job, s.title);
  }

  return [...booked.values()]
    .filter((b) => b.jobs.size > 1)
    .map((b) => ({ date: b.date, name: b.name, kind: b.kind, jobs: [...b.jobs.values()] }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
