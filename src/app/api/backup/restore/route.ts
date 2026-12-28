import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { replaceRows, replaceServiceTypes } from "@/lib/replaceRows";
import { FinanceDb } from "@/lib/db/financeDb";
import { putPrivate } from "@/lib/privateStore";
import { collectFullBackupData } from "../route";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const payload = await request.json();

    if (!payload || typeof payload !== "object") {
      return NextResponse.json({ error: "Arquivo de backup inválido." }, { status: 400 });
    }

    // Support both direct root format or wrapper format ({ data: { ... } })
    const data = payload.data || payload;

    // 1. Safety snapshot of current state before restoration
    try {
      const currentBackup = await collectFullBackupData();
      const safetyKey = `backups/safety-pre-restore-${Date.now()}.json`;
      await putPrivate(safetyKey, JSON.stringify(currentBackup, null, 2));
    } catch (safetyErr) {
      // Restoring deletes rows, so never proceed without a copy of the current state.
      console.error("Safety backup failed:", safetyErr);
      return NextResponse.json(
        { error: "Não foi possível salvar a cópia de segurança. Nada foi restaurado." },
        { status: 500 }
      );
    }

    const restorationSummary: Record<string, number> = {};

    // 2. Restore Leads
    if (Array.isArray(data.leads) && data.leads.length > 0) {
      const rows = data.leads.map((l: any) => ({
        id: l.id,
        name: l.name,
        company: l.company,
        email: l.email,
        whatsapp: l.whatsapp,
        project_type: l.project_type || l.projectType,
        value: l.value,
        stage: l.stage,
        details: l.details,
      }));
      await replaceRows("leads", rows);
      restorationSummary.leads = rows.length;
    }

    // 3. Restore Clients
    if (Array.isArray(data.clients) && data.clients.length > 0) {
      const rows = data.clients.map((c: any) => ({
        id: c.id,
        name: c.name,
        company: c.company,
        cnpj: c.cnpj,
        email: c.email,
        whatsapp: c.whatsapp,
        address: c.address,
        projects_count: c.projects_count || c.projectsCount || 0,
        total_value: c.total_value || c.totalValue || 0,
        responsible: c.responsible,
        notes: c.notes || "",
        logo_url: c.logo_url || c.logoUrl || null,
      }));
      await replaceRows("clients", rows);
      restorationSummary.clients = rows.length;
    }

    // 4. Restore Projects
    if (Array.isArray(data.projects) && data.projects.length > 0) {
      const rows = data.projects.map((p: any) => ({
        id: p.id,
        name: p.name,
        client_name: p.client_name || p.clientName,
        service_type: p.service_type || p.serviceType,
        date_shoot: p.date_shoot || p.dateShoot,
        date_delivery: p.date_delivery || p.dateDelivery,
        budget: p.budget,
        status: p.status,
        shot_list: p.shot_list || p.shotList || [],
        checklist: p.checklist || [],
        crew: p.crew || [],
        location: p.location || "",
        references: p.references || "",
        comments: p.comments || [],
        video_url: p.video_url || p.videoUrl || null,
        version: p.version || "v1",
      }));
      await replaceRows("projects", rows);
      restorationSummary.projects = rows.length;
    }

    // 5. Restore Tasks
    if (Array.isArray(data.tasks) && data.tasks.length > 0) {
      const rows = data.tasks.map((t: any) => ({
        id: t.id,
        title: t.title,
        project: t.project,
        assigned_to: t.assigned_to || t.assignedTo,
        due_date: t.due_date || t.dueDate,
        priority: t.priority,
        status: t.status,
        checklist: t.checklist || [],
        tags: t.tags || [],
      }));
      await replaceRows("tasks", rows);
      restorationSummary.tasks = rows.length;
    }

    // 6. Restore Equipments
    if (Array.isArray(data.equipments) && data.equipments.length > 0) {
      const rows = data.equipments.map((e: any) => ({
        id: e.id,
        name: e.name,
        category: e.category,
        serial_number: e.serial_number || e.serialNumber,
        status: e.status,
        last_maintenance: e.last_maintenance || e.lastMaintenance,
        responsible: e.responsible,
        photos: e.photos || [],
      }));
      await replaceRows("equipments", rows);
      restorationSummary.equipments = rows.length;
    }

    // 7. Restore Locations
    if (Array.isArray(data.locations) && data.locations.length > 0) {
      const rows = data.locations.map((loc: any) => ({
        id: loc.id,
        name: loc.name,
        address: loc.address,
        rate: loc.rate,
        status: loc.status,
        contact: loc.contact,
      }));
      await replaceRows("locations", rows);
      restorationSummary.locations = rows.length;
    }

    // 8. Restore Contracts
    if (Array.isArray(data.contracts) && data.contracts.length > 0) {
      const rows = data.contracts.map((c: any) => ({
        id: c.id,
        title: c.title,
        client: c.client,
        date: c.date,
        status: c.status,
      }));
      await replaceRows("contracts", rows);
      restorationSummary.contracts = rows.length;
    }

    // 9. Restore Notifications
    if (Array.isArray(data.notifications) && data.notifications.length > 0) {
      const rows = data.notifications.map((n: any) => ({
        id: n.id,
        title: n.title,
        description: n.description,
        time: n.time,
        unread: n.unread ?? true,
        type: n.type,
      }));
      await replaceRows("notifications", rows);
      restorationSummary.notifications = rows.length;
    }

    // 10. Restore Service Types
    if (Array.isArray(data.serviceTypes) && data.serviceTypes.length > 0) {
      const names = data.serviceTypes.map((s: any) => (typeof s === "string" ? s : s.name));
      await replaceServiceTypes(names);
      restorationSummary.serviceTypes = names.length;
    }

    // 11. Restore Event Media
    if (Array.isArray(data.eventMedia) && data.eventMedia.length > 0) {
      const rows = data.eventMedia.map((em: any) => ({
        id: em.id,
        name: em.name,
        date: em.date,
        price_per_photo: em.price_per_photo ?? em.pricePerPhoto ?? 15,
        package_price: em.package_price ?? em.packagePrice ?? 199,
        photos: em.photos || [],
      }));

      await replaceRows("event_medias", rows);

      restorationSummary.eventMedia = rows.length;
    }

    // Private galleries are only added back or updated, never removed: deleting the
    // record would orphan client files that a backup cannot recreate.
    if (Array.isArray(data.privateGalleries) && data.privateGalleries.length > 0) {
      const { error } = await supabase.from("private_galleries").upsert(data.privateGalleries, { onConflict: "id" });
      if (error) throw new Error(error.message);
      restorationSummary.privateGalleries = data.privateGalleries.length;
    }

    // 12. Restore Finance Data (Bank accounts, transactions, billings, payables, goals, assets)
    if (data.finance && typeof data.finance === "object") {
      await FinanceDb.save(data.finance);
      restorationSummary.finance = 1;
    }

    // 13. Restore Admin Accounts
    if (Array.isArray(data.adminAccounts) && data.adminAccounts.length > 0) {
      await putPrivate("db/admin-accounts.json", JSON.stringify(data.adminAccounts));
      restorationSummary.adminAccounts = data.adminAccounts.length;
    }

    return NextResponse.json({
      success: true,
      message: "Backup restaurado com sucesso!",
      restored: restorationSummary,
    });
  } catch (err: any) {
    console.error("Backup restoration error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
