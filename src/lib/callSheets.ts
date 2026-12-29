export interface ScheduleLine {
  time: string;
  activity: string;
}

export interface CrewMember {
  name: string;
  role: string;
  phone: string;
  time: string;
}

export interface Reply {
  name: string;
  answer: "yes" | "no";
  slot: string;
}

export interface CallSheet {
  id: string;
  token: string;
  projectId: number | null;
  title: string;
  clientName: string;
  shootDate: string;
  callTime: string;
  wrapTime: string;
  address: string;
  contact: string;
  schedule: ScheduleLine[];
  crew: CrewMember[];
  equipment: string[];
  notes: string;
  replies: Reply[];
}

/** The date and time a person is asked to show up. An answer only counts for that. */
export const slotOf = (sheet: { shootDate: string; callTime: string }, person: CrewMember) =>
  `${sheet.shootDate} ${person.time || sheet.callTime}`.trim();

export function replyOf(sheet: Pick<CallSheet, "shootDate" | "callTime" | "replies">, person: CrewMember) {
  const reply = sheet.replies?.find((r) => r.name === person.name);
  return reply && reply.slot === slotOf(sheet, person) ? reply.answer : null;
}

const text = (value: unknown, max = 200) => String(value ?? "").trim().slice(0, max);
const list = (value: unknown): any[] => (Array.isArray(value) ? value.slice(0, 100) : []);

export function fromRow(row: any): CallSheet {
  return {
    id: row.id,
    token: row.token,
    projectId: row.project_id ?? null,
    title: row.title,
    clientName: row.client_name,
    shootDate: row.shoot_date,
    callTime: row.call_time,
    wrapTime: row.wrap_time,
    address: row.address,
    contact: row.contact,
    schedule: row.schedule || [],
    crew: row.crew || [],
    equipment: row.equipment || [],
    notes: row.notes,
    replies: (row.call_sheet_replies || []).map((r: any) => ({ name: r.name, answer: r.answer, slot: r.slot })),
  };
}

/** Database row built only from the fields the panel may write, with empty lines dropped. */
export function editableRow(body: any) {
  return {
    project_id: Number(body?.projectId) || null,
    title: text(body?.title),
    client_name: text(body?.clientName),
    shoot_date: text(body?.shootDate, 10),
    call_time: text(body?.callTime, 5),
    wrap_time: text(body?.wrapTime, 5),
    address: text(body?.address, 300),
    contact: text(body?.contact),
    schedule: list(body?.schedule)
      .map((l) => ({ time: text(l?.time, 5), activity: text(l?.activity) }))
      .filter((l) => l.activity),
    crew: list(body?.crew)
      .map((c) => ({ name: text(c?.name), role: text(c?.role), phone: text(c?.phone, 30), time: text(c?.time, 5) }))
      .filter((c) => c.name),
    equipment: list(body?.equipment).map((e) => text(e)).filter(Boolean),
    notes: text(body?.notes, 4000),
  };
}

/** Equipment of `sheet` that another call sheet of the same day also asks for. */
export function doubleBooked(sheet: { id?: string; shootDate: string; equipment: string[] }, others: CallSheet[]) {
  if (!sheet.shootDate) return [];
  const taken = others.filter((o) => o.id !== sheet.id && o.shootDate === sheet.shootDate).flatMap((o) => o.equipment);
  return sheet.equipment.filter((e) => taken.includes(e));
}

export const mapLink = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/** WhatsApp link for a Brazilian number typed in any format. */
export function whatsappLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return "";
  return `https://wa.me/${digits.length <= 11 ? "55" : ""}${digits}`;
}
