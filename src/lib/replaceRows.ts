import { supabase } from "@/lib/supabaseServer";

/**
 * Makes a table match `rows` without ever emptying it first: write (upsert), and
 * only if that worked remove the rows that are no longer in the list.
 */
export async function replaceRows(table: string, rows: Record<string, any>[], key = "id") {
  if (rows.length === 0) return;

  const keys = rows.map((row) => row[key]);
  if (keys.some((value) => value === undefined || value === null || value === "")) {
    throw new Error(`Há itens sem "${key}" em ${table}. Nada foi alterado.`);
  }
  if (new Set(keys.map(String)).size !== keys.length) {
    throw new Error(`Há itens com "${key}" repetido em ${table}. Nada foi alterado.`);
  }

  const { data: existing, error: readError } = await supabase.from(table).select(key);
  if (readError) throw new Error(readError.message);

  const { error: writeError } = await supabase.from(table).upsert(rows, { onConflict: key });
  if (writeError) throw new Error(writeError.message);

  const keep = new Set(keys.map(String));
  const extras = (existing || []).map((row: any) => row[key]).filter((value) => !keep.has(String(value)));
  if (extras.length > 0) {
    const { error: deleteError } = await supabase.from(table).delete().in(key, extras);
    if (deleteError) throw new Error(deleteError.message);
  }
}

/** Service types are unique by name: keep the id of each existing name. */
export async function replaceServiceTypes(names: string[]) {
  const unique = Array.from(new Set(names));
  const { data, error } = await supabase.from("service_types").select("id, name");
  if (error) throw new Error(error.message);
  const ids = new Map((data || []).map((row: any) => [row.name, Number(row.id)]));
  let next = Math.max(0, ...ids.values());
  await replaceRows("service_types", unique.map((name) => ({ id: ids.get(name) ?? ++next, name })));
}
