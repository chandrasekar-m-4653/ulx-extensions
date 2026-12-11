# SDK Extension Client

- Load `ZSDK.min.js` before `bs-frame-client.js`.
- Initialize once and wait for completion before rendering host data or enabling actions:

```javascript
const app = await ZBackstage.extension.init();
```

- Load seamlessly. Render the page header at once and show PrimeReact `Skeleton` placeholders (or `SectionSkeleton`) shaped like the pending content while `init()` and the first data load run. Never show "Connecting to Backstage…", "Initializing…", or similar copy, and never use an info `Message`, `ProgressSpinner`, overlay mask, or full-page spinner for loading. Refreshes keep current content visible; mutations use the `Button` `loading` prop. Details: the Loading states section of CLIENT.md.
- On initialization failure, show a content-level error ("This page could not be loaded.") with a retry action. Do not mention the SDK or the host connection.
- Use the augmented `app` APIs; do not call the underlying Sigma `get`, `set`, `remove`, or raw request methods.
- Read host context from initialized metadata such as `app.portalId`, `app.eventId`, `app.spaceId`, and `app.user`. Treat location-specific metadata as optional unless the selected location guarantees it. `app.user.appearance` is `{ theme, font, color }` with final CSS classes. The host also posts `{ type: "bs-theme", appearance }` when appearance changes.
- Use `app.api` for Backstage v3 APIs. Follow the API rule: pass documented snake_case query names in the final argument, put write payloads in `body`, and read the raw REST JSON body.
- Use `app.request({ apiType, url, connection, method, headers, data })` only for connector-backed external/DRE calls. Add each absolute URL hostname to `whiteListedDomains`. When `connection` is set, add that link name to `dcConnectors`.
- Use `app.storage.set/get/delete` for extension-scoped JSON-serializable state.
- Use `app.ui.notify(message, { type })`, `app.ui.confirm`, `app.ui.alert`, `app.ui.modal`, `app.ui.openPane`, `app.ui.closePane`, and `app.ui.closeModal` for host UI.
- `app.ui.openPane(paneName, data)` opens a product pane. Supported names are `addExhibitor`, `addOrder`, `addRsvpGuest`, `addDiscountCodeGuest`, `addAccessCodeGuest`, `addSpeaker`, and `addSponsor`. Pass a plain object and only the fields documented in CLIENT.md. Call it from the widget after the toolbar menu location has opened that widget.
- Use `app.widget.render(widgetId)` only for a manifest widget whose `viewMode` is `sidePane` or `modal`.
- Register parent-to-extension actions as `${widgetId}-${method}` with `app.action.register`.
- Subscribe with `app.event.on`; retain handler references and unsubscribe with `app.event.off` when appropriate.
- Clear stale GET data with `app.cache.clear(resourceName)` or request `{ skipCache: true }`.
- Report user-facing failures through host UI and log technical context without secrets.
- Disable controls while asynchronous mutations are pending and restore them in `finally`.
- Never place connector credentials, API secrets, authorization headers, or private keys in widget source.

Prefer `async`/`await`, focused functions, and explicit initialization failure UI. Do not assume an API operation exists; fail with an actionable message when a required runtime operation is unavailable.
