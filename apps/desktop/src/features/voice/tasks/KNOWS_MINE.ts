import type { InboxProvider } from '../../inbox/types';

export const KNOWS_MINE: ReadonlySet<InboxProvider> = new Set<InboxProvider>([
  'linear',
  'jira',
  'github',
  'gitlab',
]);
