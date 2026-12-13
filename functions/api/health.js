// Authenticated, read-only health check for the Preview D1 connection.
// Required Preview settings: ACCESS_TEAM_DOMAIN, ACCESS_AUD, and D1 binding DB.
// This endpoint never reads or returns application records and never writes data.

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, max-age=0",
    "Pragma": "no-cache"
  }
});

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
}

function decodeJsonPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function verifyAccessJwt(request, env) {
  const teamDomain = String(env.ACCESS_TEAM_DOMAIN || "").replace(/\/+$/, "");
  const audience = String(env.ACCESS_AUD || "").trim();
  if (!teamDomain || !audience) {
    return { ok: false, reason: "configuration_missing" };
  }

  let expectedIssuer;
  try {
    expectedIssuer = new URL(teamDomain);
    if (expectedIssuer.protocol !== "https:" || expectedIssuer.pathname !== "/" ||
        expectedIssuer.search || expectedIssuer.hash || expectedIssuer.username ||
        expectedIssuer.password) {
      return { ok: false, reason: "configuration_missing" };
    }
  } catch {
    return { ok: false, reason: "configuration_missing" };
  }

  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return { ok: false, reason: "access_token_missing" };
  if (token.length > 12000) return { ok: false, reason: "token_too_large" };

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return { ok: false, reason: "token_malformed" };

    const header = decodeJsonPart(parts[0]);
    const claims = decodeJsonPart(parts[1]);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return { ok: false, reason: "token_header_invalid" };
    let receivedIssuer;
    try {
      receivedIssuer = new URL(String(claims.iss));
    } catch {
      return {
        ok: false,
        reason: "token_issuer_mismatch",
        expectedIssuerHost: expectedIssuer.host,
        receivedIssuerHost: "unparseable"
      };
    }
    if (
      receivedIssuer.protocol !== "https:" ||
      receivedIssuer.origin !== expectedIssuer.origin ||
      (receivedIssuer.pathname !== "/" && receivedIssuer.pathname !== "") ||
      receivedIssuer.search ||
      receivedIssuer.hash ||
      receivedIssuer.username ||
      receivedIssuer.password
    ) {
      return {
        ok: false,
        reason: "token_issuer_mismatch",
        expectedIssuerHost: expectedIssuer.host,
        receivedIssuerHost: receivedIssuer.host || "missing-host",
        receivedIssuerProtocol: receivedIssuer.protocol,
        receivedIssuerPath: receivedIssuer.pathname,
        receivedIssuerHasQuery: Boolean(receivedIssuer.search),
        receivedIssuerHasFragment: Boolean(receivedIssuer.hash)
      };
    }

    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!audiences.includes(audience)) return { ok: false, reason: "token_audience_mismatch" };

    const now = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(claims.exp) || claims.exp <= now) return { ok: false, reason: "token_expired_or_missing_expiry" };
    if (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now + 60)) return { ok: false, reason: "token_not_yet_valid" };
    if (claims.iat !== undefined && (!Number.isFinite(claims.iat) || claims.iat > now + 60)) return { ok: false, reason: "token_issued_in_future" };
    if (claims.type !== "app") return { ok: false, reason: "token_type_unexpected" };
    if (typeof claims.email !== "string" || !claims.email.trim()) return { ok: false, reason: "token_email_missing" };

    const certsUrl = teamDomain + "/cdn-cgi/access/certs";
    const certsResponse = await fetch(certsUrl, {
      headers: { "Accept": "application/json" },
      cf: { cacheTtl: 300, cacheEverything: true }
    });
    if (!certsResponse.ok) return { ok: false, verificationUnavailable: true };

    const jwks = await certsResponse.json();
    const jwk = Array.isArray(jwks.keys)
      ? jwks.keys.find(key => key.kid === header.kid && key.kty === "RSA" && (!key.alg || key.alg === "RS256"))
      : null;
    if (!jwk) return { ok: false, reason: "signing_key_not_found" };

    const publicKey = await crypto.subtle.importKey(
      "jwk",
      { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const signedContent = new TextEncoder().encode(parts[0] + "." + parts[1]);
    const signature = decodeBase64Url(parts[2]);
    const signatureValid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      signature,
      signedContent
    );
    if (!signatureValid) return { ok: false, reason: "signature_invalid" };

    return { ok: true, email: claims.email.trim().toLowerCase() };
  } catch {
    return { ok: false, reason: "token_validation_exception" };
  }
}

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
    return json({
      ok: true,
      authenticated: true,
      database: true,
      message: "Access identity verified and D1 is reachable."
    });
  } catch {
    return json({
      ok: false,
      authenticated: true,
      database: false,
      error: "D1 health check failed."
    }, 503);
  }
}
