import type { ListGridColumn } from '@goodboy/ui';

export const BRANCH_LIST_COLUMNS: ReadonlyArray<ListGridColumn> = [
  { key: 'branch', width: 'fill', isTitle: true },
  { key: 'project', width: 112, hideBelow: 480 },
  { key: 'state', width: 190, isShrinkable: true },
  { key: 'changes', width: 96, align: 'end', isNumeric: true, tone: 'hint', hideBelow: 600 },
  { key: 'runs', width: 56, align: 'end', isNumeric: true, tone: 'hint' },
];
