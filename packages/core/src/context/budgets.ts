import type { SlotKey } from './slots';

export const SLOT_BUDGETS = {
  goal: 280,
  decisions: 1_200,
  open_questions: 800,
  files_touched: 1_600,
  last_output_summary: 2_000,
} satisfies Record<SlotKey, number>;

export const PREAMBLE_SLOT_TOTAL_BUDGET = 6_100;

export const LEAD_NOTES_BUDGETS = {
  goal: SLOT_BUDGETS.goal,
  ruled: SLOT_BUDGETS.decisions,
  decided: SLOT_BUDGETS.decisions,
  constraints: 700,
  questions: SLOT_BUDGETS.open_questions,
  failed: 700,
  earlier: 700,
} as const;
