# Color resolution (centralized)

## 1. Where inconsistent color logic existed

- **GraphRenderer.jsx**: All palette constants and resolution logic lived inline (Organization, Directory, Team, Person). Team color depended on a local `directoryByTeamId` map and `getTeamColor(dirName)`; Directory used `DIRECTORY_COLORS[node.label]` with a default. Person used `PERSON_FILL` and `ROLE_BORDER_COLORS[node.role]`. This was the only place that applied graph node colors, but it was duplicated conceptually with the legend (RoleLegend used the same constants directly). Any future second consumer (e.g. admin list with colored dots) would have had to duplicate logic.
- **NodeDetailsPanel.jsx**: Person icon used `text-green-600`, implying "Person = green" in the UI and risking confusion with role-based graph colors.
- **Creation flow**: Color was never stored in the backend or set by Admin/import; it was always derived at render time in GraphRenderer. Inconsistency (“some teams default to green”) could occur when the Team’s parent directory was missing or not yet in the graph (e.g. HAS_TEAM link not loaded or team created before directory link existed), so the same fallback logic could behave differently depending on graph shape. There was no single place that defined “unknown = neutral (no green).”

## 2. What was removed

- From **GraphRenderer.jsx**: Removed all local color constants (`ORGANIZATION_COLOR`, `DIRECTORY_COLORS`, `getTeamColor`, `PERSON_FILL`, `ROLE_BORDER_COLORS`) and the inline `if (node.group === …)` color assignment. Removed direct use of link source/target as map keys; resolution now uses stable node ids.
- From **NodeDetailsPanel.jsx**: Removed green from the Person icon (replaced with `text-slate-600`).
- No hardcoded node color logic remains in AdminPanel, NodeForm, JSON import handler, or anywhere else; they do not set or read node colors.

## 3. How the centralized resolver works

- **Single module**: `utils/colorResolver.js` is the only place that defines the palette and resolution rules.
- **API**:
  - `resolveNodeColor(node, context)` → `{ fill, border? }`
    - **Organization**: `fill` = organization color.
    - **Directory**: `fill` = `directoryColorMap[node.label]` or neutral default (no green).
    - **Team**: Resolves parent Directory from `context.directoryByTeamId` and `context.nodes`; `fill` = team shade for that directory, or neutral if unresolved (logs a warning).
    - **Person**: `fill` = neutral person fill; `border` = `roleColorMap[node.role]` or neutral gray.
  - `getRoleBorderColor(role)` for legend/UI.
  - `getPersonFillColor()` for legend/UI.
  - `COLOR_CONSTANTS` for link color etc.
- **GraphRenderer** builds `colorContext = { directoryByTeamId, nodes }` from `graphData` and calls `resolveNodeColor(node, colorContext)` inside `paintNode`. RoleLegend uses `getRoleBorderColor(role)` and `getPersonFillColor()`.
- **Fallbacks**: Unknown directory/team/person/role all use neutral grays (`#6b7280`, `#E0E0E0`, `#C0C0C0`). No green default anywhere.

## 4. Confirmation

- **Manual creation**: Nodes created in the Admin Panel get no color from the backend; on the next load/re-render the graph uses the same `graphData` and `resolveNodeColor(node, colorContext)`. Color is identical for the same node type, directory, and role.
- **JSON import**: Same as above; import only creates/updates nodes and links. Color is determined at render time by the resolver.
- **Editing**: Edits (e.g. role, team/directory) change `graphData`; the graph re-renders and `resolveNodeColor` is called again with updated context. Colors update with the data.
- **Re-render / refresh**: Colors are derived from current `graphData` and context every time; no caching of color by creation path. Behavior is deterministic and scalable.

## 5. No unintended green default

- **Palette**: The only green in the palette is the intentional **Software Engineer** role border (`#10b981`). All other fallbacks in `colorResolver.js` are gray (`NEUTRAL_FALLBACK`, `NODE_FILL_NEUTRAL`, `TEAM_NEUTRAL`, `ROLE_BORDER_COLORS.default`).
- **UI**: Success messages (AdminPanel, NodeList, etc.) still use green for “success” semantics; these are not node colors. The Person icon in NodeDetailsPanel is now slate, not green. No graph node color defaults to green.
