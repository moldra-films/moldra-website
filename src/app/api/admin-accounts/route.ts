import { NextResponse } from "next/server";
import { supabase, usingServiceRole } from "@/lib/supabaseServer";
import { getAuth, unauthorized, forbidden } from "@/lib/apiAuth";
import { replaceRows } from "@/lib/replaceRows";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const auth = await getAuth(request);
  if (!auth) return unauthorized();
  try {
    const { data, error } = await supabase.from("profiles").select("*");
    if (error) throw error;
    
    const mapped = (data || []).map((profile: any) => {
      let avatarUrl = profile.avatar_url || profile.avatarUrl || "";
      let displayName = profile.name || profile.email?.split("@")[0] || "Usuário";
      
      // Fallback if avatar is stored inside JSON name or metadata
      if (!avatarUrl && typeof displayName === "string" && displayName.startsWith("{") && displayName.includes("avatarUrl")) {
        try {
          const parsed = JSON.parse(displayName);
          avatarUrl = parsed.avatarUrl || "";
          displayName = parsed.name || profile.email?.split("@")[0] || "Usuário";
        } catch {}
      }

      return {
        id: profile.id,
        email: profile.email,
        name: displayName,
        role: profile.role || "client",
        avatarUrl: avatarUrl,
        createdAt: profile.created_at || profile.createdAt || new Date().toISOString()
      };
    });

    // Non-admin users may only see their own account record.
    const visible = auth.isAdmin ? mapped : mapped.filter((a: any) => String(a.email).toLowerCase() === auth.email);

    return NextResponse.json(visible, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    });
  } catch (err: any) {
    console.error("Failed to read from Supabase 'profiles' table:", err.message);
    return NextResponse.json({ error: "Não foi possível ler as contas." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await getAuth(request);
  if (!auth) return unauthorized();
  try {
    const body = await request.json();

    if (body?.password !== undefined) {
      // "Create access" from the panel. It has to happen here: signing up in the
      // browser would swap the admin's session for the new user's.
      if (!auth.isAdmin) return forbidden();
      return createAccess(body);
    }

    if (Array.isArray(body)) {
      // Replacing the whole account list is an admin-only operation.
      if (!auth.isAdmin) return forbidden();
      // Full list replacement (from Settings tab)
      const toRow = (acc: any) => ({
        id: acc.id,
        email: acc.email,
        name: acc.avatarUrl ? JSON.stringify({ name: acc.name || acc.email.split("@")[0], avatarUrl: acc.avatarUrl }) : (acc.name || acc.email.split("@")[0]),
        role: acc.role,
        created_at: acc.createdAt || new Date().toISOString(),
      });
      // Never save a list that would leave the panel without an administrator.
      if (!body.some((acc: any) => acc?.role === "admin")) {
        return NextResponse.json({ error: "A lista precisa ter pelo menos um administrador." }, { status: 400 });
      }
      await replaceRows("profiles", body.map(toRow), "email");
    } else if (body && typeof body === "object") {
      // Single row insertion (from Sign-Up or Google login).
      // Non-admins can only register THEMSELVES as a plain client, and can
      // never overwrite an existing account (prevents privilege escalation).
      if (!auth.isAdmin) {
        if (String(body.email || "").toLowerCase() !== auth.email) return forbidden();
        const { data: existing } = await supabase
          .from("profiles")
          .select("id")
          .ilike("email", auth.email.replace(/[\\%_]/g, (c) => `\\${c}`))
          .limit(1);
        if (existing && existing.length > 0) {
          return NextResponse.json({ success: true, message: "Account already registered" });
        }
        body.role = "client";
      }
      const insertRow = {
        id: body.id,
        email: body.email,
        name: body.avatarUrl ? JSON.stringify({ name: body.name || body.email.split("@")[0], avatarUrl: body.avatarUrl }) : (body.name || body.email.split("@")[0]),
        role: body.role,
        avatar_url: body.avatarUrl || null,
        created_at: body.createdAt || new Date().toISOString()
      };

      const { error: upsertError } = await supabase.from("profiles").upsert(insertRow, { onConflict: "email" });
      if (upsertError) {
        const fallbackRow = {
          id: body.id,
          email: body.email,
          name: body.avatarUrl ? JSON.stringify({ name: body.name || body.email.split("@")[0], avatarUrl: body.avatarUrl }) : (body.name || body.email.split("@")[0]),
          role: body.role,
          created_at: body.createdAt || new Date().toISOString()
        };
        const { error: fallbackError } = await supabase.from("profiles").upsert(fallbackRow, { onConflict: "email" });
        if (fallbackError) throw fallbackError;
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error writing admin-accounts to Supabase:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

const PROTECTED_EMAILS = ["admin@moldrafilms.com.br"];

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

async function createAccess(body: any) {
  if (!usingServiceRole) {
    return NextResponse.json({ error: "O servidor não está configurado para criar logins (falta SUPABASE_SERVICE_ROLE_KEY)." }, { status: 501 });
  }
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const role = body.role === "admin" ? "admin" : "client";
  const name = String(body.name || "").trim() || email.split("@")[0];
  if (!email || password.length < 6) {
    return NextResponse.json({ error: "Informe o e-mail e uma senha com pelo menos 6 caracteres." }, { status: 400 });
  }

  const { data: existing, error: readError } = await supabase.from("profiles").select("id").ilike("email", escapeLike(email)).limit(1);
  if (readError) throw readError;
  if (existing?.length) {
    return NextResponse.json({ error: "Já existe um acesso com este e-mail." }, { status: 409 });
  }

  // A login may be left over without a panel profile: reuse it with the new password
  const login = { password, email_confirm: true, user_metadata: { name, role, avatar_url: body.avatarUrl || undefined } };
  const leftover = await findAuthUserIdByEmail(email);
  const { data, error } = leftover
    ? await supabase.auth.admin.updateUserById(leftover, login)
    : await supabase.auth.admin.createUser({ email, ...login });
  if (error) throw error;

  const account = { id: data.user.id, email, name, role, avatarUrl: body.avatarUrl || undefined, createdAt: new Date().toISOString() };
  const { error: profileError } = await supabase.from("profiles").insert({
    id: account.id,
    email,
    name: account.avatarUrl ? JSON.stringify({ name, avatarUrl: account.avatarUrl }) : name,
    role,
    created_at: account.createdAt,
  });
  if (profileError) throw profileError;
  return NextResponse.json({ success: true, account });
}

/** Finds a Supabase Auth (login) user by e-mail. */
async function findAuthUserIdByEmail(email: string): Promise<string | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const users = data?.users || [];
    const found = users.find((u) => (u.email || "").toLowerCase() === email);
    if (found) return found.id;
    if (users.length < 200) break;
  }
  return null;
}

/**
 * Removes an account COMPLETELY: the panel profile AND the Supabase login.
 * (Deleting only the profile left the login behind, so the same e-mail could
 * never be registered again: "user already exists".)
 * Body: { email: string }
 */
export async function DELETE(request: Request) {
  const auth = await getAuth(request);
  if (!auth) return unauthorized();
  if (!auth.isAdmin) return forbidden();

  if (!usingServiceRole) {
    return NextResponse.json(
      { error: "O servidor não está configurado para excluir logins (falta SUPABASE_SERVICE_ROLE_KEY)." },
      { status: 501 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body?.email || "").trim().toLowerCase();

    if (!email) return NextResponse.json({ error: "E-mail é obrigatório." }, { status: 400 });
    if (PROTECTED_EMAILS.includes(email)) {
      return NextResponse.json({ error: "Este é o acesso administrativo principal e não pode ser removido." }, { status: 400 });
    }
    if (email === auth.email) {
      return NextResponse.json({ error: "Você não pode remover a sua própria conta." }, { status: 400 });
    }

    // Never remove the last administrator.
    const { data: admins } = await supabase.from("profiles").select("email").eq("role", "admin");
    const otherAdmins = (admins || []).filter((a: any) => String(a.email || "").toLowerCase() !== email);
    const targetIsAdmin = (admins || []).some((a: any) => String(a.email || "").toLowerCase() === email);
    if (targetIsAdmin && otherAdmins.length === 0) {
      return NextResponse.json({ error: "Não é possível remover o último administrador." }, { status: 400 });
    }

    const authUserId = await findAuthUserIdByEmail(email);
    if (authUserId) {
      const { error: deleteAuthError } = await supabase.auth.admin.deleteUser(authUserId);
      if (deleteAuthError) throw deleteAuthError;
    }

    const { error: profileError } = await supabase.from("profiles").delete().ilike("email", escapeLike(email));
    if (profileError) throw profileError;

    return NextResponse.json({ success: true, loginDeleted: !!authUserId });
  } catch (error: any) {
    console.error("Error deleting account:", error);
    return NextResponse.json({ error: error.message || "Erro ao remover usuário." }, { status: 500 });
  }
}
