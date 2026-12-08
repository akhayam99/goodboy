export const SCRIPT_ROW_CELL = {
  glyph: 'flex size-5 shrink-0 items-center justify-center',
  meta: 'flex w-40 shrink-0 items-center justify-end gap-tight truncate text-meta tabular-nums text-muted-foreground',
  action: 'flex w-7 shrink-0 items-center justify-center',
  resting:
    'opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 has-[:focus-visible]:opacity-100',
} as const;
