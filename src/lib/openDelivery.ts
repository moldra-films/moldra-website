import { supabase } from "@/lib/supabaseServer";

/** The delivery behind a link, or null when it does not exist or has expired. */
export async function openDelivery(token: string) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return null;
  const { data, error } = await supabase.from("deliveries").select("*").eq("token", token).maybeSingle();
  if (error) throw error;
  if (!data || (data.expires_at && new Date(data.expires_at).getTime() < Date.now())) return null;
  return data;
}
