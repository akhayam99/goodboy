import { SITE } from '../../../lib/site';
import type { MoreItem } from './MoreItem';

const FEATURES = SITE.features;

export const MORE_ITEMS: readonly MoreItem[] = [
  { title: 'Shared notes', text: 'Every agent reads the decisions', href: `${FEATURES}#context` },
  {
    title: 'Several repositories',
    text: 'One session, a pull request for each',
    href: `${FEATURES}#context`,
  },
  { title: 'Workflows', text: 'Save the steps you repeat', href: `${FEATURES}#workflows` },
  { title: 'Usage limits', text: 'See what each plan has left', href: `${FEATURES}#providers` },
  { title: 'Worktrees', text: 'One branch per session, kept apart', href: `${FEATURES}#context` },
  { title: 'Terminal', text: 'Run commands beside the work', href: `${FEATURES}#agents` },
  { title: 'Monitoring', text: 'See who holds each port', href: `${FEATURES}#context` },
  { title: 'Storage', text: 'Free old worktrees, with Undo', href: `${FEATURES}#storage` },
];
