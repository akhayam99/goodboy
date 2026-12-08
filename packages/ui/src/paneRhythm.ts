export const SPACE_PX = {
  tight: 8,
  default: 16,
  section: 32,
  inset: 24,
} as const;

export const EDGE_PX = {
  text: SPACE_PX.inset,
  actionsEnd: SPACE_PX.inset,
  cardBleed: SPACE_PX.default,
  rowBleed: 12,
} as const;

export const BOARD_LANE_GAP_PX = SPACE_PX.default;

export const PANE_GROUPS_GAP_PX = SPACE_PX.section;

export const BOARD_LANE_MIN_REM = 12.25;

export const BOARD_LANE_MAX_REM = 20;

export const BOARD_LANE_SCROLL_MIN_REM = 11;

export const BOARD_LANE_GAP_REM = 0.75;

export const BOARD_LANE_FADE_PX = 32;

export const PANE_GROUPS_GAP_REM = 2;

export const HEADER_BAND_PX = 48;

export const HEADER_META_PX = 16;

export const PANE_RHYTHM = {
  inset: 'px-6',
  headerInset: 'pt-2',
  head: {
    trail: 'h-6',
    rows: 'gap-2',
    under: 'pb-3',
  },
  block: 'gap-3',
  pinnedInset: 'pt-3 pb-5',
  pinnedUnderBand: 'pb-5',
  headerRow: 'h-8',
  firstRow: 'h-10 pt-2',
  headerMeta: 'h-4',
  header: 'px-6 py-5',
  body: 'px-6 py-5',
  dock: 'px-6 py-4',
  stack: 'flex flex-col gap-6',
  groups: 'flex flex-col gap-8',
  below: {
    title: 'pb-2',
    section: 'pb-2',
  },
  prose: 'max-w-[var(--measure)]',
  transcript: {
    turns: 'flex flex-col gap-8',
    blocks: 'flex flex-col gap-4 [&>li:empty]:hidden',
  },
  message: {
    user: 'max-w-[calc(100%-3rem)]',
  },
  hero: 'max-w-[640px]',
  detail: {
    band: 'px-6 py-2',
    body: 'px-6 py-4',
  },
  rail: {
    header: 'px-3 py-3',
    body: 'px-3 py-3',
    dock: 'px-3 py-3',
  },
  navRail: {
    inset: 'px-2',
    edge: 'pt-px',
    groupGap: 'gap-4',
    body: 'px-2 py-3',
    row: 'px-2 min-h-8',
    rowTwo: 'px-2 py-1 min-h-12',
    nest: 'pl-6',
    door: 'h-7 px-2',
    doorGap: 'gap-1',
    icon: 'flex w-3 shrink-0 items-center justify-center',
    mark: 'flex size-4 shrink-0 items-center justify-center',
    action: 'absolute right-8 top-0.5 flex size-6 items-center justify-center',
  },
  property: {
    group: 'flex flex-col gap-1',
    grid: 'grid grid-cols-[88px_minmax(0,1fr)] items-start gap-x-2 gap-y-1',
    label: 'flex h-7 items-center pl-2',
    value: 'flex min-h-7 min-w-0 flex-wrap items-center gap-x-2 gap-y-1 px-2',
    groupGap: 'gap-6',
  },
  tree: {
    row: 'min-h-12',
    line: 'h-7',
    meta: 'h-5',
    stateRow: 'min-h-12 px-2 py-1',
    stateHead: 'h-7 px-2',
    stateGroups: 'flex flex-col gap-4',
  },
  board: {
    pad: 'px-6 pb-5',
    laneGap: 'gap-3',
    maxWidth: 'max-w-[103rem]',
    lanesFive: 'grid-cols-[repeat(5,minmax(12.25rem,20rem))]',
    lanesFour: 'grid-cols-[repeat(4,minmax(12.25rem,20rem))]',
    lanesScroll: 'w-max grid-cols-[repeat(4,12.25rem)]',
    laneStack: 'gap-3',
    lane: 'gap-2 rounded-lg bg-subtle p-2',
    halves: 'gap-3',
    cardGap: 'gap-2',
  },
  sessionList: {
    pad: 'px-2 pb-2',
    cardGap: 'gap-2',
    rowInset: 'px-2',
    headerInset: 'pl-4 pr-2',
    rowGap: 'gap-1',
    listGap: 'gap-3',
    labelGap: 'gap-1',
    menuTrigger: 'size-7',
  },
} as const;
