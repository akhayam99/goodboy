import type { ListGridColumn } from '@goodboy/ui';

export const LEAD_AGENT_COLUMNS = [
  { key: 'state', width: 16 },
  { key: 'role', width: 120, tone: 'secondary' },
  { key: 'title', width: 'fill', isTitle: true },
  { key: 'word', width: 112, tone: 'secondary' },
  { key: 'age', width: 48, align: 'end', isNumeric: true, tone: 'hint', hideBelow: 480 },
] as const satisfies ReadonlyArray<ListGridColumn>;
