# Component Architecture

All UI lives under `src/components/`. Pages must compose these shared
pieces instead of inventing page-specific layouts, tokens, or icons.

## Layers

```
components/
├── ui/            Design-system primitives (no domain knowledge)
│   ├── Button.tsx      Button + buttonClassName() for styled <Link>s
│   ├── Card.tsx        Card section shell + canonical StatCard
│   ├── Page.tsx        PageShell, PageHeader, StatGrid, Toolbar,
│   │                   FormGrid, CardFooter, SplitLayout
│   ├── Form.tsx        Field, Input, Select, Textarea, SearchInput
│   ├── Badge.tsx       Badge, statusTone(), ProgressBar
│   ├── Feedback.tsx    Spinner, Skeleton(s), PageLoading, EmptyState,
│   │                   ErrorState, DetailRow, SectionTitle
│   ├── Overlays.tsx    Modal (portaled), Tabs, Pagination
│   ├── DataTable.tsx   Column-driven table with loading/error/empty states
│   ├── ResourcePage.tsx  Standard CRUD list+form page (used by most modules)
│   ├── Icon.tsx        Single inline-SVG icon set (Icon / ActionIcon)
│   ├── Avatar.tsx Toast.tsx PdfViewer.tsx DistributionChart.tsx
│   └── index.ts        Barrel — import from "@/components/ui"
├── layout/        Application shell (applied once via route-group layouts)
│   ├── AppShell.tsx    Sidebar + Header + centered main column
│   ├── Sidebar.tsx Header.tsx NotificationPopover.tsx
│   ├── navigation.tsx  Single source for nav groups, icons, permissions,
│   │                   and page titles (sidebar + header both read it)
│   ├── AuthGuard.tsx SidebarState.tsx
├── auth/          Auth-only screens (AuthLayout split panel, GoogleSignIn)
└── modules/       Domain components grouped by feature
    └── trainee-dashboard/  CurrentModuleCard, TaskQueue,
                            TodayJournalCard, EvaluationCard, types
```

## Routing layouts

- `src/app/(app)/layout.tsx` wraps every authenticated page in `AppShell`.
  Pages must **not** wrap themselves in a layout component.
- `src/app/(auth)/layout.tsx` wraps login/register in `AuthLayout`.
- Route groups do not affect URLs.

## Rules

1. **Tokens only.** Use design tokens (`bg-surface`, `text-ink`,
   `text-muted`, `border-line`, `bg-brand`, semantic
   `success/warning/danger` + `-soft`/`-border`) defined in
   `src/app/globals.css`. No raw palette classes (`slate-*`, `red-*`,
   `emerald-*`, `light-*`) and no page-specific arbitrary values for
   spacing/color/type.
2. **Standard page structure:**
   `PageShell > PageHeader (+ actions) > StatGrid / Toolbar / Card`.
   Content column is the shell's `max-w-[1440px]` with `px-4/6/8, py-5/6`.
3. **Icons** come from `Icon`/`ActionIcon` only — no material-symbol
   font spans or ad-hoc inline SVGs in pages.
4. **Stacking:** header z-20 · mobile scrim z-30 · sidebar z-40 ·
   popover/modal z-50 · toast z-[60].
5. **Buttons that are links** use `buttonClassName()` so they match
   `Button` exactly.
6. Extract anything domain-specific used by one module into
   `components/modules/<module>/`; anything used by 2+ modules belongs
   in `components/ui/`.
