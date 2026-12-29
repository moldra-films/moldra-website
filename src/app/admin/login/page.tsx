"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { KeyRound, Mail, AlertCircle } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      const userEmail = data.user?.email || "";

      // Fetch allowed accounts from our R2 database to verify active status
      const accountsRes = await fetch("/api/admin-accounts");
      const parsed = await accountsRes.json();
      const activeAccounts = Array.isArray(parsed) 
        ? parsed 
        : (parsed && typeof parsed === "object" && !parsed.error ? [parsed] : []);
      

      const isActive = activeAccounts.some((acc: any) => acc.email.toLowerCase() === userEmail.toLowerCase());

      if (!isActive) {
        await supabase.auth.signOut();
        throw new Error("Esta conta foi desativada ou removida pelo administrador.");
      }

      const dbAccount = activeAccounts.find((acc: any) => acc.email.toLowerCase() === userEmail.toLowerCase());
      if (dbAccount?.role !== "admin") {
        await supabase.auth.signOut();
        throw new Error("Acesso negado. Esta página de login é restrita à equipe administrativa.");
      }

      // Set cookie for Next.js Middleware check
      document.cookie = "moldra-session=active; path=/; max-age=86400";
      document.cookie = "moldra-role=admin; path=/; max-age=86400";

      router.push("/admin");
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Email ou senha incorretos.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-dvh bg-[#09090a] font-sans lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden lg:block">
        <Image src="/about_cinematic.png" alt="" fill sizes="50vw" priority className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090a] via-[#09090a]/50 to-transparent" />
        <p className="absolute bottom-12 left-12 right-12 font-display text-3xl font-semibold leading-snug text-white">
          Bastidores da <span className="text-primary">Moldra Films</span>
        </p>
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Área da equipe</p>
            <h1 className="mt-2 font-display text-2xl font-semibold text-white">Entrar no painel</h1>
          </div>

        {/* Login form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1.5 tracking-wider">
              E-mail Corporativo
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@moldrafilms.com.br"
                className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-4 py-3.5 text-sm text-white focus:outline-none focus:border-primary font-sans font-light"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1.5 tracking-wider">
              Senha de Acesso
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-4 py-3.5 text-sm text-white focus:outline-none focus:border-primary font-sans font-light"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2 text-xs text-red-400 font-sans">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-light leading-relaxed">{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-primary hover:bg-[#B39356] text-black font-semibold rounded-xl text-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? "Autenticando..." : "Entrar no Painel"}
          </button>

          <Link href="/redefinir-senha" className="block text-center text-[11px] text-primary hover:underline">
            Esqueceu a senha?
          </Link>
        </form>

          <a href="/" className="block text-center text-xs text-gray-500 hover:text-white">Voltar ao site</a>
        </div>
      </main>
    </div>
  );
}
