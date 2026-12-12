import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const css = readFileSync("design-system.css", "utf8");
const failures = [];
const assert = (condition, message) => { if (!condition) failures.push(message); };

const importAt = html.lastIndexOf('<style id="gsm-design-system-import">');
const bodyCloseAt = html.lastIndexOf("</body>");
assert(importAt > 0 && bodyCloseAt > importAt, "design-system.css must load immediately before </body>.");
assert(!/color:\s*#f7f5fb[^}]*;[^}]*text-shadow/i.test(html), "Legacy light-mode white metric text override remains.");
assert(!/html\[data-theme=["']light["']\][^{]*\.gsm10-stat\s*\{[^}]*color:\s*#f7f5fb/i.test(html), "Legacy light-mode dark-stat text override remains.");

const templates = ["store", "neon", "fantasy", "pastel", "cyber", "earth", "gold", "arctic"];
for (const template of templates) {
  assert(html.includes(`data-gsm-template="${template}"`) || template === "store", `Template palette missing from index.html: ${template}`);
}
for (const template of ["pastel", "earth", "arctic"]) {
  assert(css.includes(`html[data-theme="dark"][data-gsm-template="${template}"]`), `Dark-mode palette missing for ${template}.`);
}
for (const token of ["--gsm-ds-text:", "--gsm-ds-text-muted:", "--gsm-ds-surface-subtle:", "--gsm-ds-accent:", "--gsm-ds-border:"]) {
  assert(css.includes(token), `Required semantic token missing: ${token}`);
}
assert(/\.metric[\s\S]*?color:\s*var\(--gsm-ds-text\)\s*!important/.test(css), "Metric primary-text contract is missing.");
assert(/\.metric[\s\S]*?color:\s*var\(--gsm-ds-text-muted\)\s*!important/.test(css), "Metric secondary-text contract is missing.");

function balanced(source, open, close) {
  let depth = 0;
  for (const char of source) {
    if (char === open) depth++;
    if (char === close && --depth < 0) return false;
  }
  return depth === 0;
}
assert(balanced(css, "{", "}"), "design-system.css has unbalanced braces.");
assert(balanced(css, "(", ")"), "design-system.css has unbalanced parentheses.");

const styleBlocks = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)];
for (let i = 0; i < styleBlocks.length; i++) {
  const block = styleBlocks[i][1];
  assert(balanced(block, "{", "}"), `Inline style block ${i + 1} has unbalanced braces.`);
}

if (failures.length) {
  console.error("Design-system audit FAILED:");
  for (const failure of failures) console.error(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`Design-system audit passed: ${templates.length} templates, dark/light token contract, metric contrast, stylesheet placement, and ${styleBlocks.length} inline style blocks checked.`);
}
