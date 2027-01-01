import type { ListGridColumn } from '@goodboy/ui';

export const WORKFLOW_LIST_COLUMNS = [
  { key: 'name', width: 'fill', isTitle: true },
  { key: 'steps', width: 56, align: 'end', isNumeric: true },
  { key: 'runs', width: 152, align: 'end', isNumeric: true },
  { key: 'start', width: 92, align: 'end' },
  { key: 'actions', width: 28, align: 'end' },
] as const satisfies ReadonlyArray<ListGridColumn>;
