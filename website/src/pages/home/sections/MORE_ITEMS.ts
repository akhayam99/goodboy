import { SITE } from '../../../lib/site';
import type { MoreItem } from './MoreItem';

const FEATURES = SITE.features;

export const MORE_ITEMS: readonly MoreItem[] = [
  { title: 'Browser', text: 'Point at what should change', href: `${FEATURES}#tools` },
  { title: 'Monitoring', text: 'See who holds each port', href: `${FEATURES}#context` },
  { title: 'Storage', text: 'Free old worktrees, with Undo', href: `${FEATURES}#storage` },
  { title: 'Workflows', text: 'Save the steps you repeat', href: `${FEATURES}#workflows` },
  { title: 'Usage limits', text: 'See what each plan has left', href: `${FEATURES}#providers` },
  { title: 'Worktrees', text: 'One branch per session, kept apart', href: `${FEATURES}#context` },
  { title: 'Terminal', text: 'Run commands next to the session', href: `${FEATURES}#context` },
  { title: 'Ask', text: 'Ask where any session stands', href: `${FEATURES}#running` },
];
