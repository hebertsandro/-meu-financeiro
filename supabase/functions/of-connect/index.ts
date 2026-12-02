// Open Finance via Pluggy (intermediário regulado). Secrets: PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET.
// Ações: {action:'token'} -> accessToken do widget; {action:'sync', itemId} -> importa contas/cartões.
const SB = Deno.env.get("SUPABASE_URL")!, SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CID = Deno.env.get("PLUGGY_CLIENT_ID"), CSEC = Deno.env.get("PLUGGY_CLIENT_SECRET");
const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: H });
const P = "https://api.pluggy.ai";
async function apiKey() {
  const r = await fetch(`${P}/auth`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: CID, clientSecret: CSEC }) });
  if (!r.ok) throw new Error("auth " + r.status);
  return (await r.json()).apiKey as string;
}
const rest = (path: string, init: RequestInit = {}) => fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, "Content-Type": "application/json", ...(init.headers || {}) } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: H });
  try {
    const u = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: SRK, Authorization: req.headers.get("Authorization") || "" } });
    if (!u.ok) return json({ error: "unauthorized" }, 401);
    const uid = (await u.json()).id as string;
    if (!CID || !CSEC) return json({ error: "not_configured" });
    const body = await req.json().catch(() => ({}));
    const key = await apiKey();
    if (body.action === "token") {
      const r = await fetch(`${P}/connect_token`, { method: "POST", headers: { "X-API-KEY": key, "Content-Type": "application/json" }, body: JSON.stringify({ clientUserId: uid }) });
      if (!r.ok) return json({ error: "token " + r.status }, 502);
      return json({ accessToken: (await r.json()).accessToken });
    }
    if (body.action === "sync") {
      const itemId = String(body.itemId || "");
      if (!/^[0-9a-f-]{36}$/i.test(itemId)) return json({ error: "invalid" }, 400);
      const ir = await fetch(`${P}/items/${itemId}`, { headers: { "X-API-KEY": key } });
      if (!ir.ok) return json({ error: "item " + ir.status }, 502);
      const item = await ir.json();
      if (item.clientUserId !== uid) return json({ error: "forbidden" }, 403);
      const cr = await rest("of_connections?on_conflict=user_id,item_id&select=id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" }, body: JSON.stringify({ user_id: uid, provider: "pluggy", item_id: itemId, institution_name: item.connector?.name || null, status: item.status || null, last_sync: new Date().toISOString() }) });
      if (!cr.ok) return json({ error: "db " + cr.status }, 500);
      const connId = (await cr.json())[0].id;
      const ar = await fetch(`${P}/accounts?itemId=${itemId}`, { headers: { "X-API-KEY": key } });
      if (!ar.ok) return json({ error: "accounts " + ar.status }, 502);
      const rows = ((await ar.json()).results || []).map((a: any) => {
        const credit = a.type === "CREDIT", cd = a.creditData || {};
        return { user_id: uid, connection_id: connId, ext_id: a.id, kind: credit ? "credit" : "bank", name: a.name || a.marketingName || "Conta", balance: Number(a.balance) || 0, credit_limit: credit ? Number(cd.creditLimit) || null : null, available_limit: credit ? Number(cd.availableCreditLimit) || null : null, due_date: credit && cd.balanceDueDate ? String(cd.balanceDueDate).slice(0, 10) : null, updated_at: new Date().toISOString() };
      });
      if (rows.length) {
        const up = await rest("of_accounts?on_conflict=user_id,ext_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify(rows) });
        if (!up.ok) return json({ error: "db " + up.status }, 500);
      }
      return json({ ok: true, accounts: rows.length });
    }
    return json({ error: "invalid" }, 400);
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500); }
});
