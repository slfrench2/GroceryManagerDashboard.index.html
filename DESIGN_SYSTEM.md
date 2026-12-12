# Grocery Store Manager — Design System

## Purpose
This document is the source of truth for the dashboard's visual rules. Themes may change the palette and decorative treatment; they must not change component behavior, hierarchy, spacing logic, interaction states, or accessibility requirements.

## Architecture
1. **Theme layer:** sets palette values only (canvas, surfaces, text, borders, accent, and status colors).
2. **Semantic token layer:** maps theme values to stable `--gsm-ds-*` roles in `design-system.css`.
3. **Component layer:** cards, metrics, buttons, navigation, forms, badges, tables, and dialogs consume semantic tokens.
4. **Feature layer:** feature CSS may control layout and component-specific structure, but must not introduce a new palette or redefine shared component states.

New themes must be added by defining tokens, not by writing new selectors for every dashboard section.

## Color roles
- Canvas: page background.
- Surface / raised surface / subtle surface: cards, nested panels, and low-emphasis containers.
- Primary text: headings, values, names, and essential information.
- Secondary text: descriptions and supporting labels.
- Border: separators, outlines, and control edges.
- Accent: selected navigation, primary actions, links, and intentional highlights.
- On-accent: foreground placed on the accent surface.
- Success / warning / danger / info: fixed semantic status roles. These remain recognizable in every theme and must not be repurposed as decoration.

Never use a low-contrast color for a metric value, heading, label, placeholder, or action. Text must be readable against the actual surface behind it, including nested dark panels.

## Component rules
### Cards and panels
- Use the shared surface, border, radius, and shadow tokens.
- Nested panels use the subtle or raised surface token; do not create ad-hoc black panels in light mode or pale panels in dark mode.
- Section headers, descriptions, and controls follow the same hierarchy throughout the app.

### Metrics
- Metric values use primary text.
- Metric labels and supporting text use secondary text.
- Values and labels must remain distinguishable in both light and dark mode.
- Do not assign a metric number a decorative accent unless it communicates a defined status.

### Buttons
- Primary: accent background with on-accent text.
- Secondary: neutral surface, standard border, primary text.
- Destructive: danger role; use only for irreversible or destructive actions.
- Selected: accent treatment consistent with active navigation.
- Disabled: visibly unavailable without becoming unreadable.
- Hover and focus states must be consistent and keyboard-visible.

### Forms and menus
- Inputs, selects, date/time controls, and dropdown menus use theme surface, primary text, border, and focus tokens.
- Native controls must use the correct color scheme for the active light/dark mode.
- Placeholder text is secondary, never the same color as the surface.

### Navigation and icons
- One active-state treatment across desktop and mobile navigation.
- Icons use a shared accent or semantic status role; no arbitrary pink/purple/green mixtures within one theme.
- Navigation must not introduce an accent that differs from the selected theme.

### Layout and responsive behavior
- Shared spacing scale: 4, 8, 12, 16, 20, and 24 px.
- Shared radii: 8, 12, and 18 px.
- Desktop and mobile use the same component rules; responsive changes may alter arrangement and density, not visual identity.

## Implementation rules
- Do not add new hardcoded hex/rgb/hsl colors to feature CSS or inline styles.
- Do not use `!important` to patch a theme-specific contrast problem. Fix the semantic token or component rule.
- Do not add one-off theme selectors for a component. Define the component once against semantic tokens.
- Exceptions: charts may use a documented data palette; semantic status colors may use their dedicated tokens.
- Existing legacy styling should be migrated to this system as components are touched. Avoid broad find-and-replace changes that could alter functional status colors or inline data-driven styles.

## Required validation before release
Test every supported theme in both light and dark mode, at mobile and desktop widths. At minimum inspect:
- Home, Store Snapshot, sales and reports
- Department Management, department detail, quick walks and deep inspections
- Daily checklists, tasks, associate work lists
- Staffing, schedules, call-ins and closeout
- Morning conference call
- Data protection, backups, alerts and recent activity
- Forms, dropdowns, date/time pickers, dialogs, tables, empty states, and navigation

Check contrast for all text roles, including metric values inside nested panels. Verify keyboard focus, disabled controls, selected states, and status colors. A theme is not complete until all listed component families pass.

## Change protocol
When changing the visual direction:
1. Update the theme token map only.
2. Preview the theme against the full validation checklist.
3. Fix any component that violates semantic roles in the shared component layer.
4. Do not rewrite feature markup or business logic just to change the visual theme.
