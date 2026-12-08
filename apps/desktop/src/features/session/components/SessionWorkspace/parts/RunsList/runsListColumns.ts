import type { ListGridColumn } from '@goodboy/ui';

export const RUNS_LIST_COLUMNS = [
  { key: 'state', width: 16 },
  { key: 'shape', width: 16 },
  { key: 'title', width: 'fill', isTitle: true },
  { key: 'origin', width: 200, tone: 'secondary', shouldHideWhenEmpty: true, hideBelow: 720 },
  { key: 'word', width: 112, tone: 'secondary' },
  { key: 'progress', width: 88, align: 'end', tone: 'hint', hideBelow: 560 },
  { key: 'age', width: 48, align: 'end', isNumeric: true, tone: 'hint', hideBelow: 480 },
  { key: 'verb', width: 72, align: 'end', shouldHideWhenEmpty: true },
] as const satisfies ReadonlyArray<ListGridColumn>;
