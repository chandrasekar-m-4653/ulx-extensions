# AGENTS.md

Instructions for AI coding agents working in this Backstage SDK extension starter.

## Skill

For any work on extension widgets, `plugin-manifest.json`, connectors, or packaging, use the
`sdk-extension-builder` skill at [.agents/skills/sdk-extension-builder/](.agents/skills/sdk-extension-builder/SKILL.md).
Read its `SKILL.md` first; it links the detailed references.

## Rules by file

Read the matching rule before editing:

| Editing | Read |
| --- | --- |
| `plugin-manifest.json` | [rules/sdk-extension-manifest.md](.agents/skills/sdk-extension-builder/rules/sdk-extension-manifest.md) and [MANIFEST.md](.agents/skills/sdk-extension-builder/MANIFEST.md) |
| `index.html`, widget markup, styling | [rules/sdk-extension-html.md](.agents/skills/sdk-extension-builder/rules/sdk-extension-html.md) |
| Code using `ZBackstage` / `app.*` | [rules/sdk-extension-client.md](.agents/skills/sdk-extension-builder/rules/sdk-extension-client.md) and [CLIENT.md](.agents/skills/sdk-extension-builder/CLIENT.md) |
| `app.api` calls in `src/**/*.{js,jsx}` | [rules/sdk-extension-api.md](.agents/skills/sdk-extension-builder/rules/sdk-extension-api.md) and [API.md](.agents/skills/sdk-extension-builder/API.md) |
| Widget or action icons | [ICONS.md](.agents/skills/sdk-extension-builder/ICONS.md) |

## Always

- Use React, PrimeReact, and Tailwind token classes. No Ember, web components, or `Ulx*` syntax.
- PrimeReact `Dropdown`: controlled `value` + `onChange={(e) => set(e.value)}`, explicit `optionLabel`/`optionValue`, and a `value` of the same type as the options. See the Dropdown section in `rules/sdk-extension-html.md`.
- Manifest `icon` is a bare `bs-icons1` catalog key (`"tick-thick-icon"`); the host adds the `bs-icons1` prefix.
- Load `ZSDK.min.js` before `bs-frame-client.js`, and `await ZBackstage.extension.init()` before using host APIs.
- Load seamlessly: header renders at once, pending content shows PrimeReact `Skeleton` placeholders (`SectionSkeleton`). Never show "Connecting to Backstage…"-style copy, spinners, or info messages for loading.
- Every `app.request` hostname goes in `whiteListedDomains`; every `connection` name goes in `dcConnectors`.
- Never put connector credentials, API secrets, or authorization headers in widget source.

## Commands

```bash
npm start          # local dev
npm run check      # validate
npm run build      # writes app/widget/
npm run pack       # zet pack → dist/<project>.zip
```

## Layout

- `.agents/skills/` is the canonical skills folder. `.claude/skills` and `.cursor/skills` are symlinks to it — edit files under `.agents/`.
- `.cursor/rules/*.mdc` are thin Cursor auto-attach pointers into the skill. Do not copy rule content into them.
