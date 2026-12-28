import { supabase } from "@/lib/supabaseServer";

/**
 * Screens send only what changed, so two open tabs no longer overwrite each
 * other: `{ upsert: [...], delete: [...] }`. A plain array (older open tabs)
 * only writes those items and never deletes anything.
 */
export function parseChanges(body: any): { upsert: any[]; remove: any[] } | null {
  if (Array.isArray(body)) return { upsert: body, remove: [] };
  if (body && Array.isArray(body.upsert) && Array.isArray(body.delete)) {
    return { upsert: body.upsert, remove: body.delete };
  }
  return null;
}

export async function saveRows(table: string, rows: Record<string, any>[], remove: any[], key = "id") {
  const keys = rows.map((row) => row[key]);
  if (keys.some((value) => value === undefined || value === null || value === "")) {
    throw new Error(`Há itens sem "${key}" em ${table}. Nada foi alterado.`);
  }
  if (new Set(keys.map(String)).size !== keys.length) {
    throw new Error(`Há itens com "${key}" repetido em ${table}. Nada foi alterado.`);
  }
  if (rows.length > 0) {
    const { error } = await supabase.from(table).upsert(rows, { onConflict: key });
    if (error) throw new Error(error.message);
  }
  if (remove.length > 0) {
    const { error } = await supabase.from(table).delete().in(key, remove);
    if (error) throw new Error(error.message);
  }
}

/** Service types are unique by name, so they are saved and removed by name. */
export async function saveServiceTypes(add: string[], remove: string[]) {
  const { data, error } = await supabase.from("service_types").select("id, name");
  if (error) throw new Error(error.message);
  const existing = new Set((data || []).map((row: any) => row.name));
  let next = Math.max(0, ...(data || []).map((row: any) => Number(row.id)));
  const rows = Array.from(new Set(add))
    .filter((name) => !existing.has(name))
    .map((name) => ({ id: ++next, name }));
  await saveRows("service_types", rows, []);
  await saveRows("service_types", [], remove, "name");
}
