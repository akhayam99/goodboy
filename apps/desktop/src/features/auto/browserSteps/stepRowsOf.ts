import type { BrowserStep } from '@goodboy/types';
import type { BrowserStepNow } from '../../../store/slices/browser-lend/types';

export type StepRow =
  | { readonly kind: 'over'; readonly key: string; readonly step: BrowserStep }
  | { readonly kind: 'now'; readonly key: string; readonly now: BrowserStepNow };

type Params = {
  readonly steps: ReadonlyArray<BrowserStep>;
  readonly now: BrowserStepNow | null;
};

type RowParams = {
  readonly row: StepRow | undefined;
};

const isReadDone = ({ row }: RowParams): boolean =>
  row?.kind === 'over' && row.step.what === 'read' && row.step.outcome === 'done';

export const stepRowsOf = ({ steps, now }: Params): ReadonlyArray<StepRow> => {
  const rows: StepRow[] = [];
  for (const step of steps) {
    const row: StepRow = { kind: 'over', key: step.stepId, step };
    const last = rows.at(-1);
    if (last !== undefined && isReadDone({ row }) && isReadDone({ row: last })) {
      rows[rows.length - 1] = { ...row, key: last.key };
      continue;
    }
    rows.push(row);
  }
  if (now === null || steps.some((step) => step.stepId === now.stepId)) {
    return rows;
  }
  const last = rows.at(-1);
  if (now.what === 'read' && isReadDone({ row: last })) {
    return [...rows.slice(0, -1), { kind: 'now', key: last?.key ?? now.stepId, now }];
  }
  return [...rows, { kind: 'now', key: now.stepId, now }];
};
