"use client";

import { useState, useEffect } from "react";
import { Bell, ExternalLink, Search, X, Check, MessageSquare, AlertCircle, Info, Sun, Moon, Menu } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { supabase } from "@/lib/supabaseClient";

interface AdminHeaderProps {
  title: string;
  section: string;
  onSearch: () => void;
  onMenuClick?: () => void;
}

export default function AdminHeader({ title, section, onSearch, onMenuClick }: AdminHeaderProps) {
  const { notifications, markAllNotificationsRead } = useAdmin();
  const [showNotifications, setShowNotifications] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [userName, setUserName] = useState<string>("");
  const [userEmail, setUserEmail] = useState<string>("");
  const [userAvatarUrl, setUserAvatarUrl] = useState<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("moldra_theme") as "dark" | "light" | null;
      const initialTheme = savedTheme || "dark";
      setTheme(initialTheme);
      if (initialTheme === "light") {
        document.documentElement.classList.add("light");
      } else {
        document.documentElement.classList.remove("light");
      }
    }
  }, []);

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
      console.warn("Could not fetch user profile in header:", err);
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

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("moldra_theme", nextTheme);
    if (nextTheme === "light") {
      document.documentElement.classList.add("light");
    } else {
      document.documentElement.classList.remove("light");
    }
  };

  const getDisplayName = (email: string) => {
    if (userName) return userName;
    if (!email) return "Natália Camurça";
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

  const unreadCount = notifications.filter((n) => n.unread).length;

  const getIcon = (type: string) => {
    switch (type) {
      case "approval":
        return <Check className="w-4 h-4 text-green-400" />;
      case "payment":
        return <Check className="w-4 h-4 text-primary" />;
      case "maintenance":
        return <AlertCircle className="w-4 h-4 text-red-400" />;
      default:
        return <Info className="w-4 h-4 text-blue-400" />;
    }
  };

  return (
    <header className="h-16 shrink-0 border-b border-white/5 bg-[#0B0B0B] px-4 md:px-8 flex items-center justify-between z-30 sticky top-0">
      {/* Title & Hamburger button */}
      <div className="flex items-center gap-3 min-w-0">
        {onMenuClick && (
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 rounded-xl bg-white/5 border border-white/5 text-gray-300 hover:text-white cursor-pointer shrink-0"
            title="Abrir Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0 leading-tight">
          <p className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-500 sm:block">{section}</p>
          <h1 className="truncate font-display text-base font-semibold text-white md:text-lg">{title}</h1>
        </div>
      </div>

      {/* Utilities */}
      <div className="flex items-center gap-3 sm:gap-4">
        <button
          onClick={onSearch}
          aria-label="Busca rápida"
          className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/5 bg-white/5 p-2.5 text-xs text-gray-400 hover:text-white md:w-56 md:px-3 md:py-2"
        >
          <Search className="h-4 w-4" />
          <span className="hidden flex-1 text-left md:block">Buscar...</span>
          <kbd className="hidden rounded border border-white/10 px-1.5 font-sans text-[10px] md:block">⌘K</kbd>
        </button>

        <a href="/" target="_blank" rel="noreferrer" className="hidden items-center gap-1.5 text-xs text-gray-400 hover:text-white md:flex">
          Ver site <ExternalLink className="h-3.5 w-3.5" />
        </a>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2.5 rounded-xl bg-white/5 border border-white/5 text-gray-300 hover:text-white transition-all cursor-pointer flex items-center justify-center"
          title={theme === "dark" ? "Ativar Modo Clássico (Claro)" : "Ativar Modo Escuro"}
        >
          {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Notifications Trigger */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2.5 rounded-xl bg-white/5 border border-white/5 text-gray-300 hover:text-white transition-all cursor-pointer relative"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-primary text-black font-extrabold text-[9px] w-4.5 h-4.5 rounded-full flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {showNotifications && (
            <>
              {/* Backdrop Clicker */}
              <div
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setShowNotifications(false)}
              />

              <div className="absolute right-0 mt-3 w-80 bg-dark-card border border-white/5 rounded-2xl shadow-2xl z-50 overflow-hidden">
                <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between bg-black/40">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                    Notificações
                  </h4>
                  {unreadCount > 0 && (
                    <button
                      onClick={() => {
                        markAllNotificationsRead();
                      }}
                      className="text-[10px] text-primary hover:underline font-semibold cursor-pointer"
                    >
                      Ler todas
                    </button>
                  )}
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
                  {notifications.length > 0 ? (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-4 flex gap-3 transition-colors ${
                          n.unread ? "bg-white/[0.02]" : ""
                        }`}
                      >
                        <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center shrink-0 mt-0.5">
                          {getIcon(n.type)}
                        </div>
                        <div className="flex-1">
                          <h5 className="text-xs font-bold text-white mb-0.5">{n.title}</h5>
                          <p className="text-[11px] text-gray-400 font-sans font-light leading-relaxed mb-1">
                            {n.description}
                          </p>
                          <span className="text-[9px] text-gray-500 font-sans font-light">{n.time}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center text-xs text-gray-500 font-sans">
                      Sem novas notificações
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Header Profile Mini Badge */}
        <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-white/5">
          {userAvatarUrl ? (
            <img
              src={userAvatarUrl}
              alt={displayName}
              className="w-8 h-8 rounded-full object-cover border border-primary/30 shadow-sm"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-primary/15 border border-primary/25 flex items-center justify-center text-primary font-bold text-[11px] font-display">
              {initials}
            </div>
          )}
          <div className="text-left hidden md:block">
            <span className="text-xs font-bold text-white block leading-tight truncate max-w-[110px]">
              {displayName}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
