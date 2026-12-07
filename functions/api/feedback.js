const TYPES = {
  bug: { title: "Bug Report", label: "bug-report", color: "d73a4a", description: "Problem or unexpected behavior reported from the dashboard." },
  feature: { title: "Feature Request", label: "feature-request", color: "1d76db", description: "New capability requested from the dashboard." },
  improvement: { title: "Improvement", label: "improvement", color: "0e8a16", description: "Suggested enhancement to an existing workflow." }
};
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});
const corsSafe = (request) => {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
};
async function verifyTurnstile(token, secret, remoteIp) {
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  if (!response.ok) return false;
  const result = await response.json();
  return result.success === true;
}
async function ensureLabel(repo, token, label) {
  const url = `https://api.github.com/repos/${repo}/labels`;
  const response = await fetch(url, {
    method: "POST",
    headers: githubHeaders(token),
    body: JSON.stringify({ name: label.label, color: label.color, description: label.description })
  });
  if (response.ok || response.status === 422) return true;
  return false;
}
function githubHeaders(token) {
  return { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" };
}
export async function onRequestGet({ env }) {
  const configured = Boolean(env.GITHUB_TOKEN && env.GITHUB_REPO && env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY);
  return json({ configured, siteKey: configured ? env.TURNSTILE_SITE_KEY : null });
}
export async function onRequestPost({ request, env }) {
  if (!corsSafe(request)) return json({ ok: false, message: "Request origin was not accepted." }, 403);
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO || !env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET_KEY) {
    return json({ ok: false, message: "Secure feedback has not been configured yet." }, 503);
  }
  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.includes("application/json")) return json({ ok: false, message: "Unsupported request format." }, 415);
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > 12000) return json({ ok: false, message: "Submission is too large." }, 413);
  let data;
  try { data = await request.json(); } catch { return json({ ok: false, message: "Invalid submission." }, 400); }
  if (typeof data.website === "string" && data.website.trim()) return json({ ok: true, number: "received" });
  const type = TYPES[data.type];
  const section = typeof data.section === "string" ? data.section.trim().slice(0, 80) : "";
  const summary = typeof data.summary === "string" ? data.summary.trim().slice(0, 120) : "";
  const details = typeof data.details === "string" ? data.details.trim().slice(0, 3000) : "";
  const appVersion = typeof data.appVersion === "string" ? data.appVersion.trim().slice(0, 40) : "Unknown";
  const turnstileToken = typeof data.turnstileToken === "string" ? data.turnstileToken : "";
  if (!type || !section || !summary || !details || !turnstileToken) return json({ ok: false, message: "Please complete all required fields and the security check." }, 400);
  if (summary.length < 4 || details.length < 8) return json({ ok: false, message: "Please provide a little more detail." }, 400);
  const verified = await verifyTurnstile(turnstileToken, env.TURNSTILE_SECRET_KEY, request.headers.get("CF-Connecting-IP"));
  if (!verified) return json({ ok: false, message: "Security verification failed. Please try again." }, 403);
  const repo = String(env.GITHUB_REPO);
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) return json({ ok: false, message: "Feedback destination is not configured correctly." }, 500);
  const label = { label: type.label, color: type.color, description: type.description };
  await ensureLabel(repo, env.GITHUB_TOKEN, label);
  const title = `[${type.title}] ${summary}`.slice(0, 180);
  const issueBody = [
    "## Feedback submitted from Grocery Store Manager",
    "",
    `**Type:** ${type.title}`,
    `**App section:** ${section}`,
    `**App version:** ${appVersion || "Unknown"}`,
    "",
    "## Details",
    details,
    "",
    "---",
    "_Submitted through the in-app feedback form. The submitter does not need a GitHub account._"
  ].join("\n");
  const response = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: "POST",
    headers: githubHeaders(env.GITHUB_TOKEN),
    body: JSON.stringify({ title, body: issueBody, labels: [type.label] })
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    console.error("GitHub issue creation failed", response.status, error.message || "");
    return json({ ok: false, message: "GitHub could not accept the submission. Please try again later." }, 502);
  }
  const issue = await response.json();
  return json({ ok: true, number: issue.number });
}
