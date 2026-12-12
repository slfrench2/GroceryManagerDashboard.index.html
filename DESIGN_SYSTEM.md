# Grocery Store Manager — Design System

## Purpose and source of truth
This is the visual contract for the entire dashboard. The selected template supplies a palette; light/dark mode supplies the surface and contrast mode; the shared design-system layer supplies component behavior and visual hierarchy. Feature sections must not invent their own competing color systems.

## Architecture
1. **Theme palette:** defines the colors for the ten templates: Store Operations, Neon, Fantasy, Pastel, Cyber, Earth, Gold, Arctic, and Cyberpunk.
2. **Mode palette:** each template must remain readable in both light and dark mode. Dark mode must not leave a light-only palette active.
3. **Semantic token layer:** `design-system.css` maps palette variables to stable `--gsm-ds-*` roles.
4. **Shared component layer:** cards, metrics, buttons, navigation, forms, menus, empty states, tables, and dialogs consume semantic roles.
5. **Feature layer:** feature styles may control layout, sizing, and feature-specific structure. They must not redefine shared text, surface, border, button, or status colors.

## Semantic color roles
- Canvas: page background.
- Surface / raised surface / subtle surface: cards, nested panels, and low-emphasis containers.
- Primary text: headings, metric values, names, and essential information.
- Secondary text: descriptions, metric captions, and supporting labels.
- Border: separators, outlines, and control edges.
- Accent: selected navigation, primary actions, links, and intentional highlights.
- On-accent: foreground placed on accent backgrounds.
- Success / warning / danger / info: fixed functional status roles, never decorative substitutes for the theme accent.

### Contrast rules
- Primary text and secondary text must be legible against the actual surface immediately behind them, including nested panels.
- Metric values always use primary text. Metric captions always use secondary text. Neither may inherit a decorative accent or a stale color from another theme.
- Never use opacity, text-shadow, or a low-contrast color to create hierarchy for essential text.
- Buttons must use a deliberate foreground/background pair: accent/on-accent for primary, neutral surface/primary text for secondary, and danger semantics for destructive actions.
- Placeholders are secondary text and must remain visible.
- Status colors are semantic and must remain recognizable in every theme.

## Component rules
### Cards and nested panels
- Use shared surface, border, radius, and shadow tokens.
- Nested panels use the subtle or raised surface token; no ad-hoc charcoal panels in light mode or pale panels in dark mode.
- Empty states, informational callouts, and metric tiles use semantic surface and text roles.
- Section headers, descriptions, and controls follow one hierarchy throughout the app.

### Metrics
- Values use primary text and tabular numerals.
- Labels use secondary text.
- Values and labels remain distinguishable in all ten templates and both modes.
- Decorative icons may use the theme accent; metric text may not.

### Buttons and navigation
- Primary: accent background with on-accent text.
- Secondary: neutral surface, standard border, primary text.
- Destructive: danger role, only for destructive actions.
- Selected: one active-state treatment across desktop and mobile navigation.
- Disabled: visibly unavailable without becoming unreadable.
- Hover, active, and focus states must be consistent; keyboard focus must be visible.

### Forms and menus
- Inputs, selects, date/time controls, and dropdown menus use theme surface, primary text, border, and focus tokens.
- Native controls use the correct color scheme for the active mode.
- Placeholder text is secondary and never blends into the input surface.

### Layout and responsive behavior
- Shared spacing scale: 4, 8, 12, 16, 20, and 24 px.
- Shared radii: 8, 12, and 18 px.
- Desktop and mobile use the same component rules. Responsive changes may alter arrangement and density, not visual identity.

## Implementation rules
- Do not add hardcoded hex/rgb/hsl colors to new feature styles or inline styles.
- Do not add theme-specific component selectors to solve a single component's contrast issue. Correct the shared semantic role or component rule.
- Do not use `!important` as a first-line patch. It is reserved for overriding legacy declarations during the migration and should be removed as legacy styles are retired.
- Do not use one-off opacity, text-shadow, or text-fill overrides to hide contrast defects.
- Keep functional status colors distinct from theme accent colors.
- Theme palettes may define color values; feature styles may define layout only.

## Automated and visual validation
The repository audit script checks:
- the shared stylesheet is loaded after legacy styles;
- all nine template names are represented;\n- primary and secondary text contrast reach WCAG AA (4.5:1) for every template in both modes;
- both light and dark mode token contracts exist, including dark variants for Pastel, Earth, and Arctic;
- metric values and captions map to primary and secondary text roles;
- contradictory legacy light-mode metric overrides are absent;
- CSS delimiters are balanced.

Before release, visually inspect every template in both modes at phone and desktop widths. Check Home, Store Snapshot, sales and reports, Department Management, department detail, quick walks, deep inspections, checklists, tasks, associate work lists, staffing, schedules, call-ins, closeout, morning conference call, data protection, backups, alerts, recent activity, forms, dropdowns, date/time pickers, dialogs, tables, empty states, and navigation. Verify keyboard focus, disabled controls, selected states, and status colors.

A static audit is not a substitute for browser rendering. Do not mark a visual QA item passed until it has been viewed at the relevant viewport and theme.

## Legacy migration status
The dashboard began with a large set of inline styles and theme-specific overrides. This foundation pass centralizes the shared component families most likely to produce inconsistent contrast (metrics, nested/empty panels, tasks, schedules, attendance, department status, menus, and closeout) and removes the known contradictory metric rules. It does not claim every historical color literal has been migrated: theme palette definitions, status colors, chart/report colors, and older feature-specific declarations remain in the legacy HTML. Do not bulk-replace these values. Migrate remaining feature styles by component family, preserving functional status and report/print styling, and remove superseded overrides as each family is converted.

## Change protocol
1. Change the theme palette tokens, not individual component selectors.
2. Preview the change across all ten templates and both modes.
3. Correct shared component rules when any component violates semantic roles.
4. Run the automated audit and complete the visual checklist.
5. Merge only after the audit passes and live rendering has been reviewed.


## Cyberpunk theme preview
Cyberpunk is the first isolated theme addition. It uses a near-black technical interface, neon cyan and electric magenta highlights, acid-yellow focus accents, angular panels, and hard illuminated edges. It does not use glass blur or soft gradient surfaces. Black Label is the second isolated addition. It uses warm ivory, ink-black surfaces, restrained champagne-gold accents, fine rules, and editorial spacing. It avoids neon glow and gradients. The remaining four proposed themes stay out of the preview until each is reviewed.

## Mission Control — Operations Center
- Graphite-and-signal-blue operational command-center treatment.
- Structured panels, crisp blue navigation, and clearly differentiated success, warning, and alert colors.
- Light mode uses cool technical neutrals; dark mode uses deep graphite surfaces and high-contrast blue accents.


## Synthwave — Retro Arcade
- Midnight violet surfaces with electric pink and cyan accents.
- Retro-futurist glow is reserved for selected navigation and primary actions; text and operational data remain high-contrast.
- Light mode uses pale lavender surfaces with vivid arcade accents; dark mode carries the full neon palette.


## Brutalist — Graphic Poster
- High-contrast paper-and-ink palette with signal-orange accents.
- Heavy black rules, square geometry, bold editorial hierarchy, and hard offset shadows on primary actions.
- Light mode uses warm paper; dark mode uses near-black surfaces and bright, legible type.
- Avoid soft gradients, rounded cards, glass effects, and decorative glow.
