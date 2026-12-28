import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { parseChanges, saveRows } from "@/lib/saveRows";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .order("id", { ascending: true });

    if (error) throw error;

    const mapped = (data || []).map((task: any) => ({
      id: task.id,
      title: task.title,
      project: task.project,
      assignedTo: task.assigned_to,
      dueDate: task.due_date,
      priority: task.priority,
      status: task.status,
      checklist: task.checklist || [],
      tags: task.tags || [],
    }));

    return NextResponse.json(mapped, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    });
  } catch (error: any) {
    console.error("Error reading tasks from Supabase:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const body = await request.json();

    const changes = parseChanges(body);
    if (!changes) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const items = changes.upsert;


    // 2. Insert new tasks
    if (items.length > 0 || changes.remove.length > 0) {
      const insertRows = items.map((task: any) => ({
        id: task.id,
        title: task.title,
        project: task.project,
        assigned_to: task.assignedTo,
        due_date: task.dueDate,
        priority: task.priority,
        status: task.status,
        checklist: task.checklist || [],
        tags: task.tags || [],
      }));

      await saveRows("tasks", insertRows, changes.remove);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error writing tasks to Supabase:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
