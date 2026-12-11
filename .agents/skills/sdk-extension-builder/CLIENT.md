# Backstage frame client reference

The extension runs in a Backstage iframe. Load the Sigma SDK and Backstage client in order:

```html
<script src="https://static.zohocdn.com/backstage/v1.0/javascript/sdk/ZSDK.min.js"></script>
<script src="https://static.zohocdn.com/backstage/v1.0/javascript/sdk/bs-frame-client.js"></script>
```

## Initialization

```javascript
async function initializeWidget() {
  try {
    const app = await ZBackstage.extension.init();
    return app;
  } catch (error) {
    console.error("Unable to initialize Backstage widget", error);
    throw error;
  }
}
```

Initialization augments the Sigma app with metadata and host APIs. Typical metadata includes `portalId`, `eventId`, `spaceId`, and `user`; the exact context depends on the widget location. This starter’s space-settings widget commonly receives `portalId` and `spaceId`. `user` includes `id`, `email`, `name`, `profileId`, and `appearance` when a signed-in user is present.

Do not use the underlying Sigma `get`, `set`, `remove`, or direct request contract. Use the APIs below.

## Loading states

The widget renders inside Backstage, so it must load like part of the product, not like a separate app attaching to it.

- Never show connection or setup copy: no "Connecting to Backstage…", "Initializing…", "Loading extension…", or "Please wait". Do not use an info `Message`, banner, or toast for loading.
- Render `PageLayout` and `PageHeader` immediately. Static titles and descriptions do not wait for `init()`.
- While `init()` or the first data request is pending, render PrimeReact `Skeleton` placeholders in the place and shape of the content that will replace them. Use `SectionSkeleton` from `src/components/layout/` for a standard section card, or compose `Skeleton` rows, table cells, or a circle avatar to match the real layout. Skeleton colors come from `src/theme/components.css`; do not restyle them in widget code.
- Do not use `ProgressSpinner`, full-page spinners, overlay masks, or `ProgressBar` for loading. `ProgressBar` is for real progress values only.
- For a refresh after the first render, keep the current content visible and disable the triggering control or use the PrimeReact `Button` `loading` prop. Do not swap the page back to a skeleton.
- For a mutation, use the `Button` `loading` prop and disable related controls until `finally`. Report the outcome with `app.ui.notify`.
- On initialization failure, show an actionable error about the page content ("This page could not be loaded.") with a retry button. Do not mention the SDK, the host connection, or iframes.

```jsx
{status === 'loading' ? <SectionSkeleton rows={2} /> : null}
{status === 'error' ? <ErrorState onRetry={initialize} /> : null}
{status === 'ready' ? <Content app={app} /> : null}
```

## Backstage v3 API

Use `app.api` for Zoho Backstage v3 operations. Query names, pagination, and response bodies are defined in [API.md](API.md).

`app.api` calls are host-backed. They do not add entries to `whiteListedDomains`.

GET operations are cached. Use `{ skipCache: true }` for a fresh call or:

```javascript
app.cache.clear("events");
app.cache.clear();
```

## Connector-backed external requests

```javascript
const response = await app.request({
  apiType: "api",
  url: "https://zohoapis.com/crm/v8/Contacts/search?email=user@example.com",
  connection: "readzcrm",
  method: "GET"
});
```

When a widget calls `app.request`, update `plugin-manifest.json` in the same change:

- Add each absolute URL hostname to `whiteListedDomains`.
- If the call includes `connection`, add that link name inside `dcConnectors`. Do not invent connector IDs or data-center mappings.
- Keep the `connection` value equal to the configured connector link name.
- Never embed credentials or access tokens in source.

## Extension storage

```javascript
await app.storage.set("preferences", { module: "Contacts" });
const preferences = await app.storage.get("preferences");
await app.storage.delete("preferences");
```

Values must be JSON serializable. Storage is extension scoped.

## Host UI

```javascript
app.ui.notify("Saved successfully", { type: "success" });

const confirmed = await app.ui.confirm({
  title: "Discard changes?",
  content: "Unsaved changes will be lost.",
  confirmText: "Discard",
  cancelText: "Keep editing"
});

await app.ui.alert({
  title: "Unable to continue",
  content: "Complete the required fields first."
});
```

Other lifecycle methods:

```javascript
await app.ui.openPane("addRsvpGuest", {
  email: "guest@example.com",
  name: "Ada"
});
await app.ui.closePane();
await app.ui.closeModal();
app.reload();
```

`openPane` opens a named first-party Backstage surface. It does not render another extension widget. The second argument is a plain object. The product copies supported fields and ignores the rest. Call it from the extension widget after that widget has the values. A toolbar menu location opens this widget; the menu click itself does not open the product pane.

| `paneName` | Toolbar location | Supported `data` fields |
| --- | --- | --- |
| `addExhibitor` | `backstage.exhibitor.menu` | Exhibitor form values keyed by each field's user-defined name |
| `addOrder` | `backstage.event.order.menu` | String, number, and boolean order-form fields keyed by user-defined name |
| `addRsvpGuest` | `backstage.event.rsvp.guest.menu` | `email`, `maxCompanionCount`, `name`, `lastName`, `telephone`, `company`, `designation`. Profile fields may be nested under `userProfile` |
| `addDiscountCodeGuest` | `backstage.event.discount.code.menu` | `code`, `maxRedemptions`, `canSendInviteMail`, `emailIds` (or `guests[].emailId`) |
| `addAccessCodeGuest` | `backstage.event.access.code.menu` | Same fields as `addDiscountCodeGuest` |
| `addSpeaker` | `backstage.event.speaker.menu` | `email`, `country`, `featured`, `name`, `lastName`, `designation`, `company`, `skills`, `description`, `telephone`, `alternateTelephone`, `address` |
| `addSponsor` | `backstage.event.sponsor.menu` | `companyName`, `websiteUrl`, `amount`, `description`, `sponsorshipTypeId` |

Those toolbar locations accept the same view modes as `backstage.exhibitor.menu`: `sidePane`, `modal`, `newTab`, and `popup`. They are not route pages.

## Appearance

`app.user.appearance` is available to portal, space, and event widgets:

```javascript
{
  theme: "ulx-default-mode ulx-dark-mode",
  font: "lato",
  color: "ulx-cobalt-theme"
}
```

`theme` is `ulx-default-mode`, plus `ulx-dark-mode` when dark mode is active, including a system theme that currently resolves to dark. `font` is `zoho-puvi`, `lato`, `roboto`, or `manrope`. `color` is the selected `ulx-*-theme` class. `ulx-default-theme` selects the default palette and is not added as an accent class.

The frame client applies `user.appearance` before `init()` resolves. Later product changes post:

```javascript
{ type: "bs-theme", appearance: { theme, font, color } }
```

`listenParentTheme()` in `src/theme/theme.js` applies that payload. These older messages still work:

```javascript
{ type: "bs-theme", className: "ulx-default-mode ulx-dark-mode ulx-cobalt-theme" }
{ type: "bs-theme", dark: true, accent: "ulx-cobalt-theme", font: "lato" }
```

## Render another manifest widget

```javascript
await app.widget.render("details-widget");
```

The target ID must exist in the same manifest and use `viewMode: "sidePane"` or `viewMode: "modal"`.

## Parent actions and host events

Register an action using `${widgetId}-${method}`:

```javascript
app.action.register("background-widget-sync", async (payload) => {
  return { status: "done", count: payload.ids.length };
});
```

Subscribe using event constants returned at initialization:

```javascript
function handleResponses(payload) {
  console.log("Responses loaded", payload);
}

app.event.on(
  ZBackstage.extension.EVENTS.ON_SITE_FORM_RESPONSES_LOADED,
  handleResponses
);
```

Use `app.action.deregister` and `app.event.off` when a long-lived widget replaces handlers.

## UI and error pattern

```javascript
async function save(button, saveOperation) {
  button.disabled = true;

  try {
    const result = await saveOperation();
    app.ui.notify("Saved successfully", { type: "success" });
    return result;
  } catch (error) {
    app.ui.notify("Unable to save", { type: "error" });
    console.error("Extension save failed", error);
    throw error;
  } finally {
    button.disabled = false;
  }
}
```

- Show a visible state while loading, empty, successful, and failed. Loading uses in-place skeletons as described in [Loading states](#loading-states), never connection copy.
- Use `textContent` for host and remote values.
- Validate user input before API calls.
- Do not log secrets, connector responses containing credentials, or unnecessary personal data.
- Confirm destructive actions.
