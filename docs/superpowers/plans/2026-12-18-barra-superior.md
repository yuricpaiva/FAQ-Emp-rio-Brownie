# Barra superior Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the left column with a fixed brown top bar whose beige menus keep today's destinations and access rules.

**Architecture:** A pure module decides which section is current and which items a person sees. `TopNav` renders that model as a horizontal bar, one open menu at a time. The app shell stacks the bar above the page and stops reserving a column.

**Tech Stack:** React 18, React Router 6, Vitest, existing CSS.

**Spec:** `docs/superpowers/specs/2026-12-18-barra-superior-design.md`

## Global Constraints

- Bar background `#3f2418`. Menu background `#f4eee7`. Hover row `#fffaf5`. Text `#42281d`. Icon `#73574b`.
- Each menu option has a brown left stroke. The current section has a beige underline.
- Início and Browninho are direct links. Agenda, Conhecimento, Operações and Gestão open menus.
- Gestão appears only when the person has at least one of its items.
- Agenda, Conhecimento and Operações always appear. Empty Conhecimento shows `Nenhuma categoria disponível`.
- Avatar menu copy is exactly `Editar perfil` and `Sair`. The bar does not show the word Sair.
- One menu at a time. Outside click and Escape close it.
- Phone breakpoint stays `720px`. Phone bar shows brand, bell, person and a menu button.
- No search field. PCP EB keeps its own bar. No icon-collapse mode.
- `/reservas-mesas` is Operações. `/reservas` and `/reservas/...` are Agenda.

## Review Focus

- A store user on `/reservas-mesas` must see Operações as the current section, not Agenda.
- A person without purchase access must not see Pedidos de compra, even with role `creator` or `admin`.
- Gestão must be absent when Power BI, bolão and content/admin roles are all off.
- Opening the profile menu must close a section menu, and Escape must close whichever is open.
- The notification panel must drop below the bell, not to the side of a column that no longer exists.

---

### Task 1: Navigation model

**Files:**
- Create: `frontend/src/navigation/model.js`
- Test: `frontend/src/navigation/model.test.js`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `sectionForPath(pathname: string) -> "agenda" | "knowledge" | "operations" | "management" | null`
  - `nextOpenMenu(current: string | null, menuId: string) -> string | null`
  - `buildNavigation({ hasRole: (roles: string[]) => boolean, categories: {id: string, name: string, slug: string, iconKey: string}[], access: { powerBi: boolean, forms: boolean, purchases: boolean, sac: boolean, tableReservations: boolean, pool: boolean } }) -> { primary: Item[], groups: Group[] }`
  - `Item = { id: string, label: string, to: string, icon: string }`
  - `Group = { id: string, label: string, icon: string, items: Item[] }`
  - `PROFILE_MENU = [{ id: "profile", label: "Editar perfil" }, { id: "logout", label: "Sair" }]`

- [ ] **Step 1: Write the failing test**

Cover `sectionForPath` for `/`, `/assistente`, `/reservas`, `/reservas/sala`, `/reservas-mesas`, `/pcp-eb/ordens`, `/categoria/bolos`, `/artigo/1`, `/admin/configuracoes`.

Cover `nextOpenMenu(null, "agenda") === "agenda"`, `nextOpenMenu("agenda", "agenda") === null`, `nextOpenMenu("agenda", "profile") === "profile"`.

Cover `buildNavigation` for an admin with every access flag true: Operações contains PCP EB, Planejamento, Contagem de estoque, Preenchimentos, Modelos de formulário, Pedidos de compra, Reclamações do SAC, Central de Reservas. Gestão contains Power BI, Ranking do Bolão, Painel de conteúdo, Configurações. A store role without those flags sees Contagem de estoque and Reclamações da loja, and no Gestão. `creator` with `purchases: false` does not see Pedidos de compra. Empty categories yield `items: []` on Conhecimento. `PROFILE_MENU` labels are `Editar perfil` and `Sair`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/navigation/model.test.js` from `frontend`
Expected: FAIL, cannot find the module

- [ ] **Step 3: Implement the three functions and `PROFILE_MENU` in `frontend/src/navigation/model.js`**

Use the item list and role gates already in `Sidebar.jsx`. Match `/reservas-mesas` before `/reservas`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/navigation/model.test.js` from `frontend`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/navigation/model.js frontend/src/navigation/model.test.js
git commit -m "feat: decide as seções e os itens da faixa no topo"
```

### Task 2: Top bar

**Files:**
- Create: `frontend/src/components/TopNav.jsx`
- Create: `frontend/src/styles/topnav.css`
- Modify: `frontend/src/App.jsx`
- Modify: `frontend/src/main.jsx`
- Modify: `frontend/src/components/NotificationBell.jsx`
- Delete: `frontend/src/components/Sidebar.jsx`
- Delete: `frontend/src/styles/sidebar.css`

**Interfaces:**
- Consumes: Task 1 exports. `NotificationBell` gains `onOpenChange?: (open: boolean) => void`.
- Produces: default export `TopNav` rendered by `App` where `Sidebar` was. Root class `topnav`.

- [ ] **Step 1: Write the failing test**

Add cases to `model.test.js` only if a signature from Task 1 is still missing. The bar's behavior is pinned by using `nextOpenMenu` for every open action, including profile and the phone panel (`"mobile"`).

- [ ] **Step 2: Run the model test**

Run: `npm test -- src/navigation/model.test.js` from `frontend`
Expected: PASS

- [ ] **Step 3: Implement `TopNav` and replace the column**

Move the data loading, profile dialog and logout from `Sidebar.jsx` into `TopNav.jsx`. Render `buildNavigation`. Desktop: brand, primary links, group buttons, bell (`variant` default so the panel opens under the bell), avatar button. Phone (`max-width: 720px`): hide the word row, show the menu button; the button sets the open menu to `"mobile"` and the panel lists the same groups. Avatar sets `"profile"`. `onOpenChange(true)` from the bell clears the nav menu. Changing the route clears the open menu. Outside click and Escape call `nextOpenMenu(current, current)` by setting the open menu to `null`. Delete `Sidebar.jsx` and `sidebar.css`. Styles live in `topnav.css` with the spec colors. Print rules that hid `.sidebar` also hide `.topnav`.

- [ ] **Step 4: Run the model test again**

Run: `npm test -- src/navigation/model.test.js` from `frontend`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/TopNav.jsx frontend/src/styles/topnav.css frontend/src/App.jsx frontend/src/main.jsx frontend/src/components/NotificationBell.jsx frontend/src/components/Sidebar.jsx frontend/src/styles/sidebar.css
git commit -m "feat: troca a coluna por uma faixa fixa no topo"
```

### Task 3: Page shell under the bar

**Files:**
- Modify: `frontend/src/index.css`
- Modify: `frontend/src/styles/purchases.css`

**Interfaces:**
- Consumes: root class `topnav` from Task 2
- Produces: a column shell with no leftover sidebar offset

- [ ] **Step 1: No new test.** This task only removes column offsets. The model test remains the regression check.

- [ ] **Step 2: Run the model test to confirm the baseline**

Run: `npm test -- src/navigation/model.test.js` from `frontend`
Expected: PASS

- [ ] **Step 3: Stack the shell and clear column offsets**

`.app-shell` becomes a column. `.app-shell__content--wide` fills the space under the bar instead of `100dvh` beside a column. Remove `body:has(.sidebar)` and `body:has(.sidebar--collapsed)` offsets on the PWA banner and system notifications. Place both below the bar (`top` clear of 58px). Reduced-motion rules target `.topnav` instead of `.sidebar`. Purchase print already hides `.sidebar`; also hide `.topnav`.

- [ ] **Step 4: Run the model test**

Run: `npm test -- src/navigation/model.test.js` from `frontend`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/index.css frontend/src/styles/purchases.css
git commit -m "fix: a página ocupa a largura sob a faixa"
```
