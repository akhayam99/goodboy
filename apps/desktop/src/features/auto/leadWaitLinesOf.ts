import { leadAsksOf, type LeadAsk } from '../../store/runtime/auto/asks/leadAsksOf';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { askBarsOf } from './chat/askBarOf';
import { pausedAtLimitTextOf } from './chat/pausedAtLimitTextOf';

export type LeadWaitLine = Readonly<{
  id: string;
  title: string;
  subject: string | null;
}>;

type Params = {
  readonly view: AutoTreeView;
  readonly isPausedAtLimit: boolean;
};

type AskParams = {
  readonly ask: LeadAsk;
};

const leadAskTitleOf = ({ ask }: AskParams): string => {
  switch (ask.kind) {
    case 'start':
      return `Start the ${ask.subject}?`;
    case 'push':
      return 'Push this branch?';
    case 'branch_ended':
      return 'The branch of this run is over';
    case 'merge':
    case 'pull_request':
    case 'branch_delete':
    case 'dependency':
    case 'protected_file':
      return 'The Lead asks for your OK';
    default: {
      const unreachable: never = ask.kind;
      return unreachable;
    }
  }
};

export const leadWaitLinesOf = ({ view, isPausedAtLimit }: Params): ReadonlyArray<LeadWaitLine> => {
  const barById = new Map(askBarsOf({ view }).map((bar) => [bar.askId, bar]));
  const asks = leadAsksOf({ view }).map((ask): LeadWaitLine => {
    const bar = barById.get(ask.id);
    if (bar !== undefined) {
      return { id: ask.id, title: bar.title, subject: bar.code };
    }
    return {
      id: ask.id,
      title: leadAskTitleOf({ ask }),
      subject: ask.kind === 'push' && ask.subject !== '' ? ask.subject : null,
    };
  });
  if (!isPausedAtLimit) {
    return asks;
  }
  const capUsd = view.budget?.capUsd ?? null;
  return [
    ...asks,
    {
      id: `limit:${view.tree.id}`,
      title: capUsd === null ? 'Paused at the limit' : pausedAtLimitTextOf({ capUsd }),
      subject: null,
    },
  ];
};
