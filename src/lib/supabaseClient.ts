import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder-project.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key";

export const RECOVERY_FLAG = "moldra_password_recovery";

// A password recovery e-mail may land on any page of the site. Note it before
// the client below consumes the address, and take the visitor to the form.
if (typeof window !== "undefined") {
  const hash = window.location.hash;
  const recovery = hash.includes("type=recovery");
  if (recovery) window.sessionStorage.setItem(RECOVERY_FLAG, "1");
  if ((recovery || hash.includes("error_code=otp_expired")) && window.location.pathname !== "/redefinir-senha") {
    window.location.replace(`/redefinir-senha${hash}`);
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
