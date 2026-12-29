"use client";

import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Users,
  Film,
  CheckSquare,
  DollarSign,
  Package,
  Eye,
  Cpu,
  Settings,
  ShieldCheck,
  LogOut,
  Camera,
  X,
  FileText,
  ClipboardList,
  TrendingUp,
  Download,
  BarChart3
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

interface AdminSidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export default function AdminSidebar({ activeTab, setActiveTab, isOpen, onClose }: AdminSidebarProps) {
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string>("");
  const [userName, setUserName] = useState<string>("");
  const [userAvatarUrl, setUserAvatarUrl] = useState<string>("");
  const loadUserProfile = async (email?: string) => {
    try {
      const activeEmail = email || userEmail;
      if (!activeEmail) return;
      const res = await fetch("/api/admin-accounts");
      const accounts = await res.json();
      if (Array.isArray(accounts)) {
        const found = accounts.find(
          (acc: any) => acc.email?.toLowerCase() === activeEmail.toLowerCase()
        );
        if (found) {
          if (found.name) setUserName(found.name);
          if (found.avatarUrl) setUserAvatarUrl(found.avatarUrl);
        }
      }
    } catch (err) {
      console.warn("Could not fetch user profile in sidebar:", err);
    }
  };

  useEffect(() => {
    const fetchUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (data?.user?.email) {
        setUserEmail(data.user.email);
        loadUserProfile(data.user.email);
      }
    };
    fetchUser();

    const handleUserUpdated = () => {
      loadUserProfile();
    };
    window.addEventListener("moldra-user-updated", handleUserUpdated);
    return () => window.removeEventListener("moldra-user-updated", handleUserUpdated);
  }, [userEmail]);

  const handleLogout = () => {
    document.cookie = "moldra-session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
    document.cookie = "moldra-role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
    supabase.auth.signOut().then(() => {
      router.push("/login");
    });
  };

  const getDisplayName = (email: string) => {
    if (userName) return userName;
    if (!email) return "Natália Camurça"; // Default fallback
    const lower = email.toLowerCase();
    if (lower.includes("mikelly")) return "Mikelly Maduro";
    if (lower.includes("natalia")) return "Natália Camurça";
    if (lower.includes("admin")) return "Administrador";
    return email.split("@")[0];
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const displayName = getDisplayName(userEmail);
  const initials = getInitials(displayName);

  const menuGroups = [
    { title: "Início", items: [{ id: "dashboard", label: "Visão geral", icon: LayoutDashboard }] },
    {
      title: "Comercial",
      items: [
        { id: "crm", label: "Funil e clientes", icon: Users },
        { id: "proposals", label: "Propostas", icon: FileText },
      ],
    },
    {
      title: "Produção",
      items: [
        { id: "projects", label: "Projetos e pauta", icon: Film },
        { id: "call-sheets", label: "Ordem do dia", icon: ClipboardList },
        { id: "tasks", label: "Tarefas", icon: CheckSquare },
      ],
    },
    {
      title: "Entregas",
      items: [
        { id: "event-media", label: "Galerias de fotos", icon: Camera },
        { id: "approval", label: "Aprovação", icon: Eye },
        { id: "deliveries", label: "Entrega final", icon: Download },
      ],
    },
    {
      title: "Gestão",
      items: [
        { id: "finance", label: "Financeiro", icon: DollarSign },
        { id: "profit", label: "Custo e lucro", icon: TrendingUp },
        { id: "report", label: "Relatório do mês", icon: BarChart3 },
        { id: "inventory", label: "Equipamentos", icon: Package },
      ],
    },
    {
      title: "Sistema",
      items: [
        { id: "copilot", label: "Modelos prontos", icon: Cpu },
        { id: "settings", label: "Configurações", icon: Settings },
      ],
    },
  ];

  return (
    <>
      {/* Mobile & Tablet Backdrop Overlay */}
      {isOpen && (
        <div 
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden animate-fade-in"
        />
      )}
      <aside className={`fixed lg:sticky top-0 left-0 z-50 w-64 bg-[#0B0B0B] border-r border-white/5 flex flex-col shrink-0 h-dvh transition-transform duration-300 lg:translate-x-0 ${
        isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
      }`}>
        {/* Upper Area: Logo & Menu */}
        <div className="flex flex-col flex-1 min-h-0">
          {/* Brand Logo header */}
          <div className="h-16 px-5 border-b border-white/5 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <Image src="/logo.png" alt="" width={96} height={96} className="brand-mark -ml-3 h-14 w-14 object-contain" />
              <span className="font-display text-sm font-semibold text-white">Moldra Films</span>
            </div>
            {onClose && (
              <button
                onClick={onClose}
                className="lg:hidden p-1.5 hover:bg-white/5 rounded-lg text-gray-400 hover:text-white cursor-pointer"
                title="Fechar Menu"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            )}
          </div>

        <nav aria-label="Menu do painel" className="flex-1 overflow-y-auto px-3 py-3">
          {menuGroups.map((group) => (
            <div key={group.title} className="mb-3">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-600">{group.title}</p>
              {group.items.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <div key={item.id}>
                    <button
                      onClick={() => {
                        setActiveTab(item.id);
                        onClose?.();
                      }}
                      aria-current={isActive ? "page" : undefined}
                      className="admin-nav-item relative flex w-full cursor-pointer select-none items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium"
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="flex-1 text-left">{item.label}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Footer Area: User Profile Indicator */}
      <div className="p-3 border-t border-white/5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          {userAvatarUrl ? (
            <img
              src={userAvatarUrl}
              alt={displayName}
              className="w-9 h-9 rounded-xl object-cover border border-primary/30 shadow-sm shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-xs font-display shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <span className="text-xs font-bold text-white block truncate max-w-[120px]" title={displayName}>
              {displayName}
            </span>
            <span className="text-[10px] text-gray-500 block uppercase font-sans truncate max-w-[120px]">
              {userEmail.toLowerCase().includes("admin") || userEmail.toLowerCase().includes("moldra") ? "Administrador" : "Equipe"}
            </span>
          </div>
        </div>
        
        <button
          onClick={handleLogout}
          className="p-1.5 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white rounded-md border border-white/5 cursor-pointer transition-colors"
          title="Sair do Painel"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
    </>
  );
}
