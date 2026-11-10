# SDK Extension HTML

Use React in this starter. Do not emit Ember, web-component, or `Ulx*` component syntax.

Start the widget document with these scripts in this order, then the application module:

```html
<script src="https://static.zohocdn.com/backstage/v1.0/javascript/sdk/ZSDK.min.js"></script>
<script src="https://static.zohocdn.com/backstage/v1.0/javascript/sdk/bs-frame-client.js"></script>
```

- Keep SDK URLs aligned with `src/config/project.config.js`.
- Use `<html class="h-full">`, `<body class="h-full m-0 ulx-default-mode">`, and a full-size `#root`. The host applies `user.appearance` and later `{ type: "bs-theme", appearance }` updates. Do not hard-code accent or dark classes.
- Do not link the legacy ULX editor stylesheet.
- Use PrimeReact for buttons, inputs, tables, dialogs, tags, and feedback.

## Dropdown

PrimeReact matches `value` against each option with strict equality, and renders its label as `<span class="p-dropdown-label p-inputtext">`. Both cause visible bugs if ignored.

```jsx
const SIZE_OPTIONS = [            // module scope, primitive values
  { label: '256 × 256 px', value: 256 },
  { label: '512 × 512 px', value: 512 },
];

const [size, setSize] = useState(512);   // same type as option values

<label htmlFor="qr-size" className="text-small font-medium text-text">Download size</label>
<Dropdown
  inputId="qr-size"
  value={size}
  options={SIZE_OPTIONS}
  optionLabel="label"
  optionValue="value"
  onChange={(e) => setSize(e.value)}
  className="m-size w-full"
/>
```

- Make it controlled: pass `value` and update state from `e.value` in `onChange`. A missing or stale `value` leaves the old label showing.
- Always set `optionLabel` and `optionValue`, and keep option values primitive (string, number, boolean). Without `optionValue`, `value` must be the whole option object.
- Keep `value` the same type as the option values. `512` never matches `"512"`; convert values from storage, URL params, or API strings (`Number(...)`, `String(...)`) before setting state. A mismatch renders an empty label or the placeholder.
- Define static options at module scope or with `useMemo`.
- Label it with a separate `<label htmlFor>` plus `inputId` (PrimeReact puts that id on its hidden focus input) rather than wrapping the Dropdown inside a `<label>`.
- Do not restyle `.p-dropdown-label` or the trigger in widget code. `src/theme/components.css` resets the `.p-inputtext` border on the label so the dropdown is one box with the chevron inside. If a dropdown shows a separate box around the text and a detached chevron, that reset is missing or overridden.
- Size it with the kit size classes on the Dropdown (`xs-size` … `xl-size`) and Tailwind width (`w-full`).

- Compose layout with Tailwind utilities and token classes such as `bg-body`, `bg-surface`, `text-primary`, `border-border`, `flex`, `gap-*`, `p-*`, and `w-full`.
- Avoid custom CSS, inline styles, and hard-coded colors when a token class exists.
- Use semantic controls with labels and accessible names.
- Decorative icons use `aria-hidden="true"`; meaningful images have useful `alt` text.
- Project icons that are not in the bs-icons1 sprite live at `public/icons/<action>.svg`. Use `currentColor` strokes. PrimeIcons stay on PrimeReact controls.
- Render untrusted values as text; do not inject them through `innerHTML` or `dangerouslySetInnerHTML`.
