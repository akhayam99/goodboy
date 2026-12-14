export const FIGMA_READ_BUDGETS = {
  host: 'www.figma.com',
  bounds: { x: 0, y: 0, width: 1280, height: 800 },
  pollMs: 1_000,
  maxPolls: 30,
  deadlineMs: 40_000,
  settleMs: 2_500,
  maxTextChars: 12_000,
} as const;
