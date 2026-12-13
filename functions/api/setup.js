// One-time, idempotent bootstrap for the initial manager and Store 056.
// This endpoint creates identity/membership metadata only. It does not read,
// migrate, modify, or delete any existing dashboard data.
import { verifyAccessJwt } from "../_shared/access.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, max-age=0",
    "Pragma": "no-cache"
  }
});

const STORE = Object.freeze({ id: "store-056", code: "056", name: "Store 056" });

async function stableUserId(email) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email));
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return "user_" + hex.slice(0, 32);
}

export async function onRequestPost({ request, env }) {
  const auth = await verifyAccessJwt(request, env);
  if (!auth.ok) {
    const status = auth.reason === "configuration_missing" || auth.verificationUnavailable ? 503 : 403;
    return json({ ok: false, authenticated: false, error: "A valid Cloudflare Access identity is required.", diagnostic: auth.reason || "access_token_invalid" }, status);
  }
  if (!env.DB) return json({ ok: false, error: "D1 binding DB is unavailable." }, 503);

  try {
    const email = auth.email;
    const userId = await stableUserId(email);
    const existingStore = await env.DB.prepare(
      "SELECT id FROM stores WHERE id = ?1 OR store_code = ?2 LIMIT 1"
    ).bind(STORE.id, STORE.code).first();

    if (existingStore) {
      if (existingStore.id !== STORE.id) {
        return json({ ok: false, error: "Store code is already assigned to a different store record. No changes were made." }, 409);
      }
      const membership = await env.DB.prepare(
        "SELECT role FROM store_memberships WHERE user_id = ?1 AND store_id = ?2"
      ).bind(userId, STORE.id).first();
      if (!membership) {
        return json({ ok: false, error: "Store 056 already exists and is not linked to this manager. No changes were made." }, 409);
      }
      return json({ ok: true, initialized: true, alreadyConfigured: true, store: { id: STORE.id, code: STORE.code, name: STORE.name }, role: membership.role });
    }

    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO users (id, email, display_name) VALUES (?1, ?2, NULL)"
      ).bind(userId, email),
      env.DB.prepare(
        "INSERT INTO stores (id, store_code, display_name) VALUES (?1, ?2, ?3)"
      ).bind(STORE.id, STORE.code, STORE.name),
      env.DB.prepare(
        "INSERT INTO store_memberships (user_id, store_id, role) VALUES (?1, ?2, 'store_manager')"
      ).bind(userId, STORE.id),
      env.DB.prepare(
        "INSERT INTO sync_audit_log (store_id, user_id, action, detail_json) VALUES (?1, ?2, 'initial_manager_setup', ?3)"
      ).bind(STORE.id, userId, JSON.stringify({ store_code: STORE.code }))
    ]);

    return json({ ok: true, initialized: true, alreadyConfigured: false, store: { id: STORE.id, code: STORE.code, name: STORE.name }, role: "store_manager" }, 201);
  } catch {
    // A concurrent first-time request can race on the unique store code.
    // Only report success if this verified identity now has the membership.
    try {
      const email = auth.email;
      const userId = await stableUserId(email);
      const membership = await env.DB.prepare(
        "SELECT role FROM store_memberships WHERE user_id = ?1 AND store_id = ?2"
      ).bind(userId, STORE.id).first();
      if (membership) {
        return json({ ok: true, initialized: true, alreadyConfigured: true, store: { id: STORE.id, code: STORE.code, name: STORE.name }, role: membership.role });
      }
    } catch {}
    return json({ ok: false, error: "Manager setup could not be completed. No existing dashboard data was changed." }, 409);
  }
}
