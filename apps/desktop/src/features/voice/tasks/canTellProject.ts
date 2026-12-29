import type { InboxProvider } from '../../inbox/types';
import type { TaskAsk, TaskScope } from './types';

type Params = {
  readonly provider: InboxProvider;
  readonly ask: TaskAsk;
  readonly scope: TaskScope;
};

const HOLDS_NO_PROJECT: ReadonlySet<InboxProvider> = new Set<InboxProvider>(['linear', 'jira']);

export const canTellProject = ({ provider, ask, scope }: Params): boolean =>
  ask.project.length === 0 || (scope.hasNamedProject && !HOLDS_NO_PROJECT.has(provider));
