"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { RECOVERY_FLAG, supabase } from "@/lib/supabaseClient";

const MIN_LENGTH = 8;

const input =
  "w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white focus:border-primary focus:outline-none";
const button =
  "w-full rounded-xl bg-primary py-3 text-xs font-semibold uppercase tracking-wider text-black cursor-pointer disabled:opacity-50";

export default function ResetPasswordPage() {
  // "request": ask for the e-mail. "new": arrived through the e-mail link.
  const [stage, setStage] = useState<"loading" | "request" | "new" | "done">("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const expired = window.location.hash.includes("error_code=otp_expired");
    supabase.auth.getSession().then(({ data }) => {
      // Being signed in is not enough: the form only opens for the e-mail link.
      if (data.session && window.sessionStorage.getItem(RECOVERY_FLAG)) {
        setStage("new");
        return;
      }
      if (expired) setError("Este link já expirou ou já foi usado. Peça um novo abaixo.");
      setStage("request");
    });
  }, []);

  const requestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    setBusy(false);
    if (error) setError("Não foi possível enviar agora. Aguarde alguns minutos e tente de novo.");
    else setNotice("Se este e-mail tiver uma conta, o link chega em instantes. Veja também o lixo eletrônico.");
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < MIN_LENGTH) return setError(`Use pelo menos ${MIN_LENGTH} caracteres.`);
    if (password !== confirmation) return setError("As senhas não coincidem.");

    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setBusy(false);
      return setError(
        error.code === "same_password"
          ? "A senha nova precisa ser diferente da anterior."
          : "Não foi possível salvar a senha. Peça um novo link e tente de novo."
      );
    }
    // Sign in again with the new password, on every device.
    window.sessionStorage.removeItem(RECOVERY_FLAG);
    await supabase.auth.signOut();
    document.cookie = "moldra-session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
    document.cookie = "moldra-role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
    setBusy(false);
    setStage("done");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#060606] p-6">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-white/5 bg-black/40 p-8 text-white">
        <Image src="/logo.png" alt="Moldra Films" width={160} height={45} className="mx-auto h-9 w-auto object-contain" />
        <h1 className="text-center font-display text-lg font-bold">
          {stage === "new" ? "Criar senha nova" : stage === "done" ? "Senha alterada" : "Recuperar senha"}
        </h1>

        {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-green-500/20 bg-green-500/10 p-3 text-xs text-green-400">{notice}</p>}
        {stage === "loading" && <p className="text-center text-xs text-gray-500">Carregando...</p>}

        {stage === "request" && (
          <form onSubmit={requestEmail} className="space-y-4">
            <p className="text-xs leading-relaxed text-gray-400">Digite o e-mail da sua conta para receber o link.</p>
            <input type="email" required autoComplete="email" aria-label="E-mail" placeholder="seuemail@exemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
            <button type="submit" disabled={busy} className={button}>{busy ? "Enviando..." : "Enviar link"}</button>
          </form>
        )}

        {stage === "new" && (
          <form onSubmit={savePassword} className="space-y-4">
            <input type="password" required autoComplete="new-password" aria-label="Senha nova" placeholder="Senha nova" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            <input type="password" required autoComplete="new-password" aria-label="Repita a senha nova" placeholder="Repita a senha nova" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className={input} />
            <p className="text-[11px] text-gray-500">Pelo menos {MIN_LENGTH} caracteres.</p>
            <button type="submit" disabled={busy} className={button}>{busy ? "Salvando..." : "Salvar senha"}</button>
          </form>
        )}

        {stage === "done" && <p className="text-center text-sm text-gray-300">Pronto. Agora entre com a senha nova.</p>}

        <div className="flex justify-center gap-5 text-[11px] text-gray-500">
          <Link href="/login" className="hover:text-primary">Portal do cliente</Link>
          <Link href="/admin/login" className="hover:text-primary">Administração</Link>
        </div>
      </div>
    </main>
  );
}
