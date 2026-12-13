// Store-scoped, versioned synchronization API. Browser data is not connected
// to this API until the client migration/sync adapter is implemented separately.
import { verifyAccessJwt } from "../_shared/access.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store, max-age=0" }
});

async function identity(email) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email));
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  return "user_" + hex.slice(0, 32);
}

async function authorize(request, env) {
  const auth = await verifyAccessJwt(request, env);
  if (!auth.ok) return { response: json({ ok: false, error: "Authentication required." }, auth.reason === "configuration_missing" || auth.verificationUnavailable ? 503 : 403) };
  if (!env.DB) return { response: json({ ok: false, error: "Database unavailable." }, 503) };
  const userId = await identity(auth.email);
  const membership = await env.DB.prepare(
    "SELECT m.role, m.store_id FROM store_memberships m JOIN users u ON u.id=m.user_id WHERE m.user_id=?1 AND u.email=?2 COLLATE NOCASE AND u.is_active=1 AND m.store_id='store-056'"
  ).bind(userId, auth.email).first();
  if (!membership) return { response: json({ ok: false, error: "No active Store 056 membership exists for this account." }, 403) };
  return { userId, storeId: membership.store_id };
}

const allowedTypes = new Set(["app_state", "department_management", "daily_closeouts", "home_card_states", "schedules", "task_photos"]);

export async function onRequestGet({ request, env }) {
  const access = await authorize(request, env);
  if (access.response) return access.response;
  const url = new URL(request.url);
  const since = url.searchParams.get("since");
  let query = "SELECT record_type, record_key, payload_json, version, updated_at, deleted_at FROM sync_records WHERE store_id=?1 ORDER BY updated_at";
  const stmt = since ? env.DB.prepare(query.replace(" ORDER BY", " AND updated_at>?2 ORDER BY")).bind(access.storeId, since) : env.DB.prepare(query).bind(access.storeId);
  try {
    const result = await stmt.all();
    return json({ ok: true, storeId: access.storeId, records: (result.results || []).map(row => ({ type: row.record_type, key: row.record_key, data: JSON.parse(row.payload_json), version: row.version, updatedAt: row.updated_at, deleted: Boolean(row.deleted_at) })) });
  } catch {
    return json({ ok: false, error: "Could not read synchronized records." }, 500);
  }
}

export async function onRequestPut({ request, env }) {
  const access = await authorize(request, env);
  if (access.response) return access.response;
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "Request body must be valid JSON." }, 400); }
  if (!Array.isArray(body.records) || body.records.length < 1 || body.records.length > 100) {
    return json({ ok: false, error: "Submit between 1 and 100 records per batch." }, 400);
  }
  const normalized = [];
  for (const item of body.records) {
    if (!item || !allowedTypes.has(item.type) || typeof item.key !== "string" || !item.key.trim() || item.key.length > 160 || !Number.isInteger(item.version) || item.version < 0 || !("data" in item)) {
      return json({ ok: false, error: "A record has an invalid type, key, version, or payload." }, 400);
    }
    let payload;
    try { payload = JSON.stringify(item.data); } catch { return json({ ok: false, error: "A record payload could not be encoded." }, 400); }
    if (payload.length > 250000) return json({ ok: false, error: "A record exceeds the 250 KB limit. Binary attachments must be synchronized separately." }, 413);
    normalized.push({ type: item.type, key: item.key.trim(), expected: item.version, payload });
  }
  const results = [];
  try {
    for (const item of normalized) {
      let result;
      if (item.expected === 0) {
        result = await env.DB.prepare(
          "INSERT INTO sync_records (store_id,record_type,record_key,payload_json,version,updated_by) VALUES (?1,?2,?3,?4,1,?5) ON CONFLICT(store_id,record_type,record_key) DO NOTHING"
        ).bind(access.storeId,item.type,item.key,item.payload,access.userId).run();
      } else {
        result = await env.DB.prepare(
          "UPDATE sync_records SET payload_json=?1, version=version+1, updated_by=?2, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'), deleted_at=NULL WHERE store_id=?3 AND record_type=?4 AND record_key=?5 AND version=?6"
        ).bind(item.payload,access.userId,access.storeId,item.type,item.key,item.expected).run();
      }
      if (!result.meta || result.meta.changes !== 1) {
        const current = await env.DB.prepare("SELECT version,payload_json FROM sync_records WHERE store_id=?1 AND record_type=?2 AND record_key=?3").bind(access.storeId,item.type,item.key).first();
        results.push({ type:item.type,key:item.key,ok:false,conflict:true,currentVersion:current ? current.version : 0 });
      } else {
        results.push({ type:item.type,key:item.key,ok:true,version:item.expected+1 });
      }
    }
    const conflicts = results.filter(r => r.conflict).length;
    return json({ ok: conflicts === 0, results, conflicts }, conflicts ? 409 : 200);
  } catch {
    return json({ ok: false, error: "Synchronization batch could not be saved. Review record versions before retrying." }, 500);
  }
}
