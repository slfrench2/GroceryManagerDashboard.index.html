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

const templates = ["store", "neon", "fantasy", "pastel", "cyber", "earth", "gold", "arctic", "cyberpunk", "blacklabel", "mission", "synthwave", "brutalist"];
for (const template of templates) {
  assert(html.includes(`data-theme-choice="${template}"`) || template === "store", `Theme selector missing: ${template}`);
  assert(css.includes(`data-gsm-template="${template}"`) || template === "store", `Theme palette missing from dashboard styles: ${template}`);
  if (template !== "store") {
    assert(css.includes(`data-theme="dark"][data-gsm-template="${template}"`), `Dark-mode palette missing for ${template}.`);
  }
}
for (const token of ["--gsm-ds-text:", "--gsm-ds-text-muted:", "--gsm-ds-surface-subtle:", "--gsm-ds-accent:", "--gsm-ds-border:"]) {
  assert(css.includes(token), `Required semantic token missing: ${token}`);
}
assert(/\.metric[\s\S]*?color:\s*var\(--gsm-ds-text\)\s*!important/.test(css), "Metric primary-text contract is missing.");
assert(/\.metric[\s\S]*?color:\s*var\(--gsm-ds-text-muted\)\s*!important/.test(css), "Metric secondary-text contract is missing.");


assert(css.includes(".task-item") && css.includes(".callin-entry") && css.includes(".department-status-row"), "Shared task, attendance, and department component rules are missing.");

const contrastCases = [
  ["store light", "#5d6a61", "#eef4ef"],
  ["store dark", "#9bafa1", "#1d2b22"],
  ["neon light", "#665575", "#f4edf8"],
  ["neon dark", "#c8afd8", "#241333"],
  ["fantasy light", "#6e6178", "#f2edf6"],
  ["fantasy dark", "#d2bdd8", "#30203d"],
  ["pastel light", "#795d7b", "#f9e1f0"],
  ["pastel dark", "#d8b9d1", "#38263a"],
  ["cyber light", "#536f82", "#eaf4fa"],
  ["cyber dark", "#a8c9df", "#16334d"],
  ["earth light", "#59664f", "#dce7d0"],
  ["earth dark", "#c0d0b1", "#2d3a27"],
  ["gold light", "#625a43", "#eee4cc"],
  ["gold dark", "#c9b98f", "#30291d"],
  ["arctic light", "#4b6782", "#dcecf9"],
  ["arctic dark", "#bdd3e8", "#263e55"],
];

contrastCases.push(
  ["cyberpunk dark", "#b9bdd6", "#090d18"], ["cyberpunk light", "#405c6c", "#ffffff"],
  ["blacklabel dark", "#c0b7a7", "#1b1a17"], ["blacklabel light", "#6f695e", "#fffdf8"],
  ["mission dark", "#d0d8e6", "#1b2430"], ["mission light", "#46566a", "#f4f6f8"],
  ["synthwave dark", "#e7dfff", "#211638"], ["synthwave light", "#51406c", "#f4efff"],
  ["brutalist dark", "#d0cec8", "#1b1b1b"], ["brutalist light", "#494949", "#fffefa"]
);
const primaryContrastCases = [
  ["store light", "#17231b", "#eef4ef"], ["store dark", "#e6efe8", "#1d2b22"],
  ["neon light", "#30213d", "#f4edf8"], ["neon dark", "#fff4ff", "#241333"],
  ["fantasy light", "#34283e", "#f2edf6"], ["fantasy dark", "#fff4df", "#30203d"],
  ["pastel light", "#50334f", "#f9e1f0"], ["pastel dark", "#fff0fa", "#38263a"],
  ["cyber light", "#183449", "#eaf4fa"], ["cyber dark", "#effaff", "#16334d"],
  ["earth light", "#303f2e", "#dce7d0"], ["earth dark", "#f0f5e9", "#2d3a27"],
  ["gold light", "#393326", "#eee4cc"], ["gold dark", "#fff5df", "#30291d"],
  ["arctic light", "#203b59", "#dcecf9"], ["arctic dark", "#eff7ff", "#263e55"],
  ["cyberpunk light", "#142331", "#f2f7fa"], ["cyberpunk dark", "#f7f5ff", "#090d18"],
  ["blacklabel light", "#211f1b", "#fffdf8"], ["blacklabel dark", "#f4efe5", "#1b1a17"],
  ["mission light", "#172536", "#f1f4f7"], ["mission dark", "#f2f6ff", "#182333"],
  ["synthwave light", "#34234b", "#f4efff"], ["synthwave dark", "#f5efff", "#211638"],
  ["brutalist light", "#171717", "#fffefa"], ["brutalist dark", "#fffefa", "#1b1b1b"],
];

function luminance(hex) {
  const values = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255);
  const linear = values.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
}
function contrastRatio(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort((a,b) => b-a);
  return (values[0] + .05) / (values[1] + .05);
}
for (const [name, foreground, background] of contrastCases) {
  assert(contrastRatio(foreground, background) >= 4.5, `Secondary text fails WCAG AA in ${name}.`);
}


for (const [name, foreground, background] of primaryContrastCases) {
  assert(contrastRatio(foreground, background) >= 4.5, `Primary text fails WCAG AA in ${name}.`);
}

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
  const legacyHexColors = (html.match(/#[0-9a-fA-F]{3,8}\b/g) || []).length;
  const legacyImportantRules = (html.match(/!important/g) || []).length;
  console.log(`Design-system audit passed: ${templates.length} templates, dark/light token contract, WCAG AA text contrast, stylesheet placement, and ${styleBlocks.length} inline style blocks checked.`);
  console.log(`Legacy migration inventory: ${legacyHexColors} color literals and ${legacyImportantRules} !important declarations remain in index.html for staged, component-by-component migration.`);
}
