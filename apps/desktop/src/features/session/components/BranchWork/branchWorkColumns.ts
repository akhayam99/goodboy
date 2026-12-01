import type { ListGridColumn } from '@goodboy/ui';

export const BRANCH_WORK_COLUMNS = [
  { key: 'state', width: 16 },
  { key: 'title', width: 'fill', isTitle: true },
  { key: 'word', width: 104, tone: 'secondary' },
  { key: 'age', width: 80, align: 'end', isNumeric: true, tone: 'hint' },
  { key: 'verb', width: 88, align: 'end', shouldHideWhenEmpty: true },
] as const satisfies ReadonlyArray<ListGridColumn>;
