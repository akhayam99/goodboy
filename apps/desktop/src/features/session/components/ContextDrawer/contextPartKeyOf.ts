import type { LeadNoteKey, SlotKey } from '@goodboy/core/context';

export type ContextPartKey = 'goal' | 'where' | 'decisions' | 'files' | 'questions';

const PART_OF: ReadonlyMap<string, ContextPartKey> = new Map(
  Object.entries({
    goal: 'goal',
    last_output_summary: 'where',
    constraints: 'where',
    failed: 'where',
    earlier: 'where',
    decisions: 'decisions',
    ruled: 'decisions',
    decided: 'decisions',
    files_touched: 'files',
    open_questions: 'questions',
    questions: 'questions',
  } as const satisfies Record<SlotKey | LeadNoteKey, ContextPartKey>),
);

type Params = {
  readonly key: string;
};

export const contextPartKeyOf = ({ key }: Params): ContextPartKey | null =>
  PART_OF.get(key) ?? null;
