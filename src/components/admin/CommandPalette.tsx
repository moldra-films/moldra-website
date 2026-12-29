"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckSquare, ClipboardList, FileText, Film, LayoutGrid, Search, User, Users } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { requestAction, QuickAction } from "./quickAction";

interface Props {
  open: boolean;
  onClose: () => void;
  goTo: (tab: string) => void;
  sections: { id: string; title: string }[];
}

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function CommandPalette({ open, onClose, goTo, sections }: Props) {
  return <AnimatePresence>{open && <Panel onClose={onClose} goTo={goTo} sections={sections} />}</AnimatePresence>;
}

function Panel({ onClose, goTo, sections }: Omit<Props, "open">) {
  const { projects, clients } = useAdmin();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  const create = (tab: string, action: QuickAction) => () => {
    goTo(tab);
    requestAction(action);
  };

  const all = [
    { group: "Criar", label: "Novo lead", icon: Users, run: create("crm", "new-lead") },
    { group: "Criar", label: "Nova proposta", icon: FileText, run: create("proposals", "new-proposal") },
    { group: "Criar", label: "Nova ordem do dia", icon: ClipboardList, run: create("call-sheets", "new-call-sheet") },
    { group: "Criar", label: "Novo projeto", icon: Film, run: create("projects", "new-project") },
    { group: "Criar", label: "Nova tarefa", icon: CheckSquare, run: create("tasks", "new-task") },
    ...sections.map((s) => ({ group: "Ir para", label: s.title, icon: LayoutGrid, run: () => goTo(s.id) })),
    ...projects.map((p) => ({ group: "Projetos", label: `${p.name} · ${p.clientName}`, icon: Film, run: () => goTo("projects") })),
    ...clients.map((c) => ({ group: "Clientes", label: `${c.name} · ${c.company}`, icon: User, run: () => goTo("crm") })),
  ];
  const results = all.filter((item) => plain(item.label).includes(plain(query))).slice(0, 12);
  const current = Math.min(index, results.length - 1);

  const choose = (item: (typeof all)[number] | undefined) => {
    if (!item) return;
    item.run();
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={onClose}
      className="absolute inset-0 z-[60] flex items-start justify-center bg-black/70 p-4 pt-[12vh] backdrop-blur-sm"
    >
      <motion.div
        role="dialog"
        aria-label="Busca rápida"
        initial={{ scale: 0.96, y: -10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.97, y: -8 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-dark-card shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-white/5 px-4">
          <Search className="h-4 w-4 text-gray-500" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") setIndex(Math.min(current + 1, results.length - 1));
              else if (e.key === "ArrowUp") setIndex(Math.max(current - 1, 0));
              else if (e.key === "Enter") choose(results[current]);
              else return;
              e.preventDefault();
            }}
            placeholder="Buscar projeto, cliente, tela ou ação..."
            className="palette-input w-full bg-transparent py-4 text-sm text-white outline-none"
          />
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 && <p className="p-4 text-center text-xs text-gray-500">Nada encontrado.</p>}
          {results.map((item, i) => (
            <div key={item.group + item.label + i}>
              {item.group !== results[i - 1]?.group && (
                <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-500">{item.group}</p>
              )}
              <button
                onClick={() => choose(item)}
                onMouseEnter={() => setIndex(i)}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] ${i === current ? "bg-primary/10 text-white" : "text-gray-400"}`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
