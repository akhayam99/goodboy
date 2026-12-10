import type { ListGridColumn } from '@goodboy/ui';

export const LEAD_AGENT_COLUMNS = [
  { key: 'state', width: 16 },
  { key: 'title', width: 'fill', isTitle: true },
  { key: 'word', width: 96, tone: 'secondary' },
  { key: 'age', width: 40, align: 'end', isNumeric: true, tone: 'hint', hideBelow: 360 },
] as const satisfies ReadonlyArray<ListGridColumn>;
