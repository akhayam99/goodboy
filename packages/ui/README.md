# @goodboy/ui

> **Read this when** you need to know what this package offers and where its
> parts are. **Not for** what may live in it (see
> [CONVENTIONS.md](./CONVENTIONS.md)) or a colour, a size or a rule of a
> primitive (see [DESIGN-SYSTEM.md](./DESIGN-SYSTEM.md)).

Shared presentational React components. No business logic, no Tauri APIs, no
data fetching.

- **Primitives**: `src/index.ts` is the list. Props types are exported there only
  when they are meant to be part of the API.
- **Icons**: `src/icons/index.ts`, imported as `@goodboy/ui/icons`.
- **Tokens**: `apps/desktop/src/styles.css`, under `@theme`. The app owns the
  file and the components use its semantic names.
- **`AppShell`** is the app skeleton, and the one exception to "presentational
  only": it owns the window grid and its slots, and keeps the width of the
  sidebar. [docs/navigation.md](../../docs/navigation.md) decides what fills each
  slot.
