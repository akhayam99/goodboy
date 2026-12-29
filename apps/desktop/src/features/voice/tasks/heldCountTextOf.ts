import { countNoun } from '../../../shared/utils/countNoun';
import { INBOX_SOURCE_NAME } from '../../inbox/inboxSourceName';
import type { InboxProvider } from '../../inbox/types';
import type { TaskStateAsk } from './types';

type Params = {
  readonly provider: InboxProvider;
  readonly count: number;
  readonly state: TaskStateAsk;
};

const NOUN: Readonly<Partial<Record<InboxProvider, string>>> = {
  sentry: 'error',
  bitbucket: 'pull request',
};

export const heldCountTextOf = ({ provider, count, state }: Params): string =>
  `${INBOX_SOURCE_NAME[provider]}: ${countNoun({
    count,
    one: `${state === 'all' ? '' : `${state} `}${NOUN[provider] ?? 'task'}`,
  })}`;
