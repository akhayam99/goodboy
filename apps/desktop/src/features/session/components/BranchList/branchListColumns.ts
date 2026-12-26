import type { ListGridColumn } from '@goodboy/ui';

export const BRANCH_LIST_COLUMNS: ReadonlyArray<ListGridColumn> = [
  { key: 'branch', width: 'fill', isTitle: true },
  { key: 'project', width: 112, hideBelow: 560 },
  { key: 'state', width: 196, isShrinkable: true },
  { key: 'files', width: 52, align: 'end', isNumeric: true, tone: 'hint', hideBelow: 520 },
  { key: 'changes', width: 104, align: 'end', isNumeric: true, hideBelow: 440 },
  { key: 'runs', width: 52, align: 'end', isNumeric: true, tone: 'hint', hideBelow: 760 },
];
