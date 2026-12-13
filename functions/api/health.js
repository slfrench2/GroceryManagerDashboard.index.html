// Authenticated, read-only health check for the Preview D1 connection.
import { verifyAccessJwt } from "../_shared/access.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, max-age=0",
    "Pragma": "no-cache"
  }
});

export async function onRequestGet({ request, env }) {
  const auth = await verifyAccessJwt(request, env);
  if (!auth.ok) {
    if (auth.reason === "configuration_missing") {
      return json({ ok: false, diagnostic: "configuration_missing", error: "Preview authentication is not fully configured." }, 503);
    }
    if (auth.verificationUnavailable) {
      return json({ ok: false, error: "Identity verification is temporarily unavailable." }, 503);
    }
    return json({
      ok: false,
      diagnostic: auth.reason || "access_token_invalid",
      ...(auth.reason === "token_issuer_mismatch" ? {
        expectedIssuerHost: auth.expectedIssuerHost,
        receivedIssuerHost: auth.receivedIssuerHost
      } : {}),
      error: auth.reason === "access_token_missing"
        ? "Cloudflare Access token was not forwarded to the health endpoint."
        : "Cloudflare Access token validation failed. The diagnostic identifies the failed check; no token contents are returned."
    }, 403);
  }

  if (!env.DB) {
    return json({ ok: false, authenticated: true, database: false, error: "D1 binding DB is unavailable." }, 503);
  }

  try {
    const result = await env.DB.prepare("SELECT 1 AS ok").first();
    if (!result || result.ok !== 1) throw new Error("D1 health query returned an unexpected result.");
    return json({ ok: true, authenticated: true, database: true, message: "Access identity verified and D1 is reachable." });
  } catch {
    return json({ ok: false, authenticated: true, database: false, error: "D1 health check failed." }, 503);
  }
}
