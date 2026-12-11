---
name: sdk-extension-builder
description: Builds complete Eventz Backstage SDK extensions with plugin-manifest.json, React/PrimeReact/Tailwind widgets, Backstage frame-client logic, connector declarations, and packaged app assets. Use when creating, scaffolding, or updating an extension project or extension widget.
---

# SDK Extension Builder

Build a deployable Backstage extension, not an isolated HTML mockup.

This starter ships one space-settings welcome widget. Customize `src/WelcomeWidget.jsx` and `plugin-manifest.json`, then compile the uploadable package.

Before editing, read:

- [MANIFEST.md](MANIFEST.md) for manifest contracts and mode examples.
- [CLIENT.md](CLIENT.md) for the iframe client API.
- [API.md](API.md) for Backstage v3 query names and response bodies.
- [ICONS.md](ICONS.md) for choosing a bs-icons1 key or drawing a matching 24px stroke icon.
- [rules/sdk-extension-html.md](rules/sdk-extension-html.md)
- [rules/sdk-extension-client.md](rules/sdk-extension-client.md)
- [rules/sdk-extension-api.md](rules/sdk-extension-api.md)
- [rules/sdk-extension-manifest.md](rules/sdk-extension-manifest.md)

This skill consumes existing widget locations. Adding a new host location requires coordinated changes in the Backstage host and is outside this extension-package workflow.

## 1. Establish the extension contract

Determine:

1. User workflow and widget entry point.
2. Existing widget location.
3. Presentation mode: embedded, `sidePane`, `modal`, `popup`, `newTab`, `route`, or background.
4. Compiled widget URL under `app/` (starter: `/app/widget/index.html`).
5. Backstage v3 API operations required.
6. External domains and connector link names required.
7. Host metadata expected at the chosen location.
8. The menu icon for this widget, and any action icons the page itself shows. Follow [ICONS.md](ICONS.md).

Ask only for values that cannot be inferred, especially connector IDs, data-center mappings, and external scopes.

## 2. Use the extension package structure

Source (this blueprint):

```text
extension-root/
├── plugin-manifest.json
├── index.html
├── src/
│   ├── WelcomeWidget.jsx
│   ├── main.jsx
│   ├── components/layout/
│   └── theme/
└── public/
```

Compiled widget (`npm run build`):

```text
plugin-manifest.json
app/widget/
├── index.html
└── assets/
```

Packed zip (`npm run pack` → `zet pack`):

```text
dist/<project>.zip
```

- Put every runtime file referenced by the manifest under `app/` in the built package.
- Use relative paths for local images and assets.
- Keep `plugin-manifest.json` at the package root.
- Add only files required at runtime; do not package source notes or secrets.

## 3. Create the manifest

Start from the starter `plugin-manifest.json`, then add one widget entry per surface.

- Use only a supported widget location.
- Give every widget a stable, unique ID.
- Match the manifest mode to what the host location can render.
- Give every widget a non-empty root `url` under `/app/`, including `route` and `newTab`. Use `title` for the widget label. Do not add `labelConfig`.
- Set `icon` on that widget in the same edit when a 24px `bs-icons1` key matches the project. The value is the catalog key alone, for example `"icon": "tick-thick-icon"`; the host prepends `bs-icons1`. Omit `icon` when no catalog key matches. Do not invent a key for a drawn SVG.
- When widget code calls `app.request` with a custom URL, add that URL hostname to `whiteListedDomains`.
- When that call includes `connection`, add the link name inside `dcConnectors` using the configured data center and connector ID. Do not invent those mappings.
- Ensure every `/app/...` URL resolves to a packaged file.
- Do not add `functions` or `triggers` unless the requested workflow uses them.

The starter widget uses `backstage.space.settings.left.pane` with `viewMode: "route"`, `title` `Welcome widget`, and both `url` and `navigationConfig.url` set to `/app/widget/index.html`.

## 4. Build the widget UI

Edit `src/WelcomeWidget.jsx` (or replace it) instead of hand-writing packaged HTML.

- Choose icons for this project, not a generic sample. Search the bs-icons1 catalog first. Save a drawn icon at `public/icons/<action>.svg` and use that file in the widget. Follow [ICONS.md](ICONS.md).
- Use PrimeReact for interactive controls.
- For `Dropdown`, follow the Dropdown section in [rules/sdk-extension-html.md](rules/sdk-extension-html.md): controlled `value` plus `onChange={(e) => setX(e.value)}`, explicit `optionLabel`/`optionValue`, and a `value` of the same type as the option values. Keep the `.p-dropdown` block in `src/theme/components.css`; it stops the label rendering as a second bordered box.
- Use Tailwind and token-backed classes (`bg-body`, `bg-surface`, `text-primary`, `border-border`) for layout.
- Use `PageLayout` and `PageHeader` for the iframe canvas.
- Keep ZSDK and `bs-frame-client.js` in `index.html` in that order. Do not add the legacy ULX editor stylesheet.
- Show loading, empty, success, and actionable error states. Loading is in-place PrimeReact `Skeleton` placeholders (`SectionSkeleton` for a section card) under an immediately rendered header. Never show "Connecting to Backstage…" or other connection copy, spinners, or info messages for loading. See the Loading states section of [CLIENT.md](CLIENT.md).
- Initialize with `await ZBackstage.extension.init()` before using host APIs. Local `npm start` may run without the host; keep a visible preview fallback.

```bash
npm start
npm run build
```

`npm run build` writes `app/widget/`. `npm run pack` runs `zet pack`.

## 5. Implement client behavior

Initialize before using host data:

```javascript
const app = await ZBackstage.extension.init();
```

- Use `app.api` for Backstage v3 APIs. Follow [API.md](API.md): pass documented snake_case query names in the final argument and read the raw REST JSON body.
- Use `app.request` for connector-backed external APIs. In the same change, add each request hostname to `whiteListedDomains` and each `connection` name to `dcConnectors` in `plugin-manifest.json`.
- Use `app.storage` for extension state.
- Use `app.ui` for host notifications, dialogs, panes, and modal lifecycle. `app.ui.openPane(paneName, data)` opens a product pane. Pane names, supported fields, and the matching toolbar locations are in [CLIENT.md](CLIENT.md).
- Use `app.widget.render` to open another declared side-pane or modal widget.
- Use `app.action` and `app.event` only for explicit bidirectional contracts.
- Render an actionable, content-level initialization error ("This page could not be loaded." plus retry) instead of leaving a blank iframe. Do not mention the SDK or host connection.
- Keep user input and remote values out of `innerHTML` / `dangerouslySetInnerHTML`.

## 6. Verify as one package

Before handoff:

- Run `npm run check && npm run pack`.
- Parse `plugin-manifest.json` as JSON.
- Check widget IDs and full locations are unique.
- Check each mode satisfies [MANIFEST.md](MANIFEST.md), including a root `url` on every widget.
- Check every manifest URL exists under `app/`.
- Check every HTML file loads ZSDK before the Backstage frame client.
- Check every `app.request` hostname is in `whiteListedDomains` and every `connection` name is in `dcConnectors`.
- Check `app.api` calls use documented snake_case query names and read the raw v3 JSON body from [API.md](API.md).
- Check `icon` is a bare, real catalog key (no `bs-icons1` prefix) when one was selected, and every drawn icon the widget uses exists under `public/icons/`.
- Check every `Dropdown` shows the chosen option after selection and renders as one bordered box with the chevron inside.
- Check no loading state shows connection or initialization copy, a spinner, or an info message; loading must be in-place skeletons.
- Check controls have labels, keyboard behavior, pending states, and useful errors.
- Check no credentials or environment-specific secrets are packaged.
- Exercise initialization and the primary success/failure path in a Backstage iframe when available.

Report the widget location, mode, entry file, connector/domain requirements, and verification performed.
