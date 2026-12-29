"use client";

import { useEffect, useState } from "react";
import ProposalsTab from "@/components/admin/ProposalsTab";
import { requestAction } from "@/components/admin/quickAction";
import CallSheetsTab from "@/components/admin/CallSheetsTab";
import ProfitTab from "@/components/admin/ProfitTab";
import DeliveriesTab from "@/components/admin/DeliveriesTab";
import ReportTab from "@/components/admin/ReportTab";
import CommandPalette from "@/components/admin/CommandPalette";
import "./admin.css";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import { motion, AnimatePresence } from "framer-motion";

// Tabs
import DashboardTab from "@/components/admin/DashboardTab";
import CRMTab from "@/components/admin/CRMTab";
import ProjectsTab from "@/components/admin/ProjectsTab";
import TasksTab from "@/components/admin/TasksTab";
import FinanceTab from "@/components/admin/FinanceTab";
import InventoryTab from "@/components/admin/InventoryTab";
import ApprovalTab from "@/components/admin/ApprovalTab";
import AICopilotTab from "@/components/admin/AICopilotTab";
import GalleriesArea from "@/components/admin/GalleriesArea";
import SettingsTab from "@/components/admin/SettingsTab";

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const titles: Record<string, [string, string]> = {
    dashboard: ["Visão geral", "Início"],
    crm: ["Funil e clientes", "Comercial"],
    projects: ["Projetos e pauta", "Produção"],
    tasks: ["Tarefas", "Produção"],
    finance: ["Financeiro", "Gestão"],
    inventory: ["Equipamentos e locações", "Gestão"],
    approval: ["Portal de aprovação", "Entregas"],
    proposals: ["Propostas e contratos", "Comercial"],
    "call-sheets": ["Ordem do dia", "Produção"],
    profit: ["Custo e lucro", "Gestão"],
    report: ["Relatório do mês", "Gestão"],
    deliveries: ["Entrega final", "Entregas"],
    "event-media": ["Galerias de fotos", "Entregas"],
    copilot: ["Modelos prontos", "Sistema"],
    settings: ["Configurações", "Sistema"],
  };
  const [title, section] = titles[activeTab] ?? ["Painel", "Início"];

  const renderTabContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <DashboardTab goTo={setActiveTab} />;
      case "crm":
        return <CRMTab onProposal={(id) => { setActiveTab("proposals"); requestAction("new-proposal", id); }} />;
      case "projects":
        return <ProjectsTab />;
      case "tasks":
        return <TasksTab />;
      case "finance":
        return <FinanceTab />;
      case "inventory":
        return <InventoryTab />;
      case "report":
        return <ReportTab />;
      case "deliveries":
        return <DeliveriesTab />;
      case "profit":
        return <ProfitTab />;
      case "call-sheets":
        return <CallSheetsTab />;
      case "proposals":
        return <ProposalsTab />;
      case "approval":
        return <ApprovalTab />;
      case "event-media":
        return <GalleriesArea />;
      case "copilot":
        return <AICopilotTab />;
      case "settings":
        return <SettingsTab />;
      default:
        return <DashboardTab goTo={setActiveTab} />;
    }
  };

  return (
    <div className="admin-ui flex h-dvh bg-[#0B0B0B] text-white overflow-hidden font-sans relative">
      <CommandPalette
        open={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        goTo={setActiveTab}
        sections={Object.entries(titles).map(([id, [name]]) => ({ id, title: name }))}
      />

      {/* Fixed Left Sidebar */}
      <AdminSidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* Flex-grow Main Content Panel */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Header Panel */}
        <AdminHeader 
          title={title}
          section={section}
          onSearch={() => setIsSearchOpen(true)}
          onMenuClick={() => setIsSidebarOpen(true)}
        />

        {/* Tab Content Display Area */}
        <main className="flex-1 overflow-y-auto relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="min-h-full mx-auto w-full max-w-[1500px]"
            >
              {renderTabContent()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
