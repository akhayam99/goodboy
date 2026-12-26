import type { MailWork } from '../rules/mailRuleTypes';

type Params = { readonly work: MailWork };

const LABELS = {
  reply: 'Draft a reply',
  check: 'Check first',
  time: 'Check my calendar',
  review: 'Review',
  cause: 'Find the cause',
  fix: 'Start a session',
  openItem: 'Open the thread',
  list: 'Add to Your list',
  calendar: 'Open calendar',
  openSession: 'Open session',
  openMail: null,
  none: null,
} as const satisfies Record<MailWork, string | null>;

export const mailActionLabelOf = ({ work }: Params): string | null => LABELS[work];
