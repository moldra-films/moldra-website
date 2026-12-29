/**
 * E-mails the team about something a client or crew member did. It only runs when
 * RESEND_API_KEY and NOTIFY_EMAILS (comma separated) are set, and never fails the
 * action that triggered it.
 */
export async function emailTeam(subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  const to = (process.env.NOTIFY_EMAILS || "").split(",").map((e) => e.trim()).filter(Boolean);
  if (!key || to.length === 0) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM || "Moldra Films <avisos@moldrafilms.com.br>",
        to,
        subject: subject.slice(0, 150),
        text: `${text}\n\nPainel: https://moldrafilms.com.br/admin`,
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) console.error("Team e-mail refused:", res.status, await res.text());
  } catch (error: any) {
    console.error("Team e-mail failed:", error?.message || error);
  }
}
