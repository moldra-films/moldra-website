import { supabase } from "@/lib/supabaseServer";
import type { AuthContext } from "@/lib/apiAuth";

// A project belongs to a client user if its clientName matches the user's e-mail
// or the company of their client record (which only an admin can edit). Nothing
// the user can change about their own account is trusted here.
export async function ownedProjectFilter(auth: AuthContext) {
  const names = new Set<string>([auth.email]);
  try {
    const { data } = await supabase.from("clients").select("email, company");
    for (const c of data || []) {
      if (String(c.email || "").toLowerCase() === auth.email && c.company) {
        names.add(String(c.company).trim().toLowerCase());
      }
    }
  } catch {}
  return (clientName: unknown) => names.has(String(clientName || "").trim().toLowerCase());
}
