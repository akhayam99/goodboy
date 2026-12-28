export const SPACE_PX = {
  tight: 8,
  default: 16,
  section: 32,
  inset: 24,
} as const;

export const EDGE_PX = {
  text: SPACE_PX.inset,
  actionsEnd: SPACE_PX.inset,
  rowBleed: 12,
} as const;

export const BOARD_LANE_GAP_PX = SPACE_PX.default;

export const PANE_GROUPS_GAP_PX = SPACE_PX.section;

export const BOARD_LANE_MIN_REM = 10.5;

export const BOARD_LANE_MAX_REM = 24;

export const BOARD_LANE_SCROLL_MAX_REM = 12.25;

export const BOARD_LANE_FADE_PX = 32;

const PAGE_TOP = 'pt-inset';

export const PANE_RHYTHM = {
  inset: 'px-inset',
  headerInset: PAGE_TOP,
  drawerInset: 'pt-tight',
  pageBand: `h-12 ${PAGE_TOP}`,
  head: {
    block: 'gap-tight',
    rows: 'gap-tight',
    inset: `${PAGE_TOP} pb-tight`,
    condensedInset: 'py-tight',
  },
  levelCards: 'gap-tight',
  contextFrame: 'gap-default',
  pinnedInset: `${PAGE_TOP} pb-default`,
  pinnedUnderBand: 'pb-default',
  leadUnderBand: 'pb-tight',
  headerRow: 'h-8',
  headerBack: 'h-6',
  firstRow: 'h-10 pt-2',
  headerMeta: 'min-h-4',
  header: 'px-inset py-inset',
  body: 'px-inset py-inset',
  stack: 'flex flex-col gap-section',
  below: {
    title: 'pb-section',
    section: 'pb-default',
  },
  prose: 'max-w-[var(--measure)]',
  transcript: {
    turns: 'flex flex-col gap-section [&>li[data-turn]:not(:has(>ul>li:not(:empty)))]:hidden',
    blocks: 'flex flex-col gap-default [&>li:empty]:hidden',
  },
  message: {
    user: 'max-w-[min(36rem,calc(100%-6rem))]',
  },
  hero: 'max-w-[640px]',
  navRail: {
    body: 'px-2 py-default',
    row: 'px-2 min-h-8',
    rowTwo: 'px-2 py-1 min-h-12',
  },
  property: {
    group: 'flex flex-col gap-1',
    grid: 'grid grid-cols-[88px_minmax(0,1fr)] items-start gap-x-2 gap-y-1',
    label: 'flex h-7 items-center',
    value: 'flex min-h-7 min-w-0 flex-wrap items-center gap-x-2 gap-y-1 px-2',
    groupGap: 'gap-section',
  },
  board: {
    pad: 'px-inset pb-inset',
    laneGap: 'gap-default',
    maxWidth: 'max-w-[calc(96rem+48px)]',
    lanes: 'grid-cols-[repeat(4,minmax(10.5rem,24rem))]',
    lanesScroll: 'w-max grid-cols-[repeat(4,10.5rem)]',
    lane: 'gap-tight',
    cardGap: 'gap-tight',
  },
} as const;
