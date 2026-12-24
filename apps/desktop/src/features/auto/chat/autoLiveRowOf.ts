import type { Agent, IsoDateTime, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { lastToolOf } from '../../chat/utils/lastToolOf';
import { livePhraseOf } from '../../chat/utils/livePhraseOf';
import type { TranscriptItem } from '../../chat/utils/transcript-items';
import { autoTreeLive } from '../../live-state/adapters/autoTreeLive';
import type { TailState } from '../../live-state/tailFacts';
import { leadClockStartOf } from './leadClockStartOf';
import { waitingTextOf } from './waitingTextOf';

type Params = {
  readonly view: AutoTreeView;
  readonly rootTurn: TurnState | null;
  readonly rootAgent: Pick<Agent, 'status' | 'stoppedBy' | 'stoppedAt'>;
  readonly lastItem: TranscriptItem | undefined;
  readonly project: string | null;
};

export type AutoLiveRowFacts = Readonly<{
  state: Extract<TailState, 'working' | 'waiting'>;
  phrase: string;
  startedAt: IsoDateTime;
}>;

export const autoLiveRowOf = ({
  view,
  rootTurn,
  rootAgent,
  lastItem,
  project,
}: Params): AutoLiveRowFacts | null => {
  if (view.tree.phase === 'stopping') {
    return null;
  }
  const facts = autoTreeLive({
    view,
    rootTurn,
    rootAgent,
    lastTool: lastToolOf({ lastItem }),
    project,
  });
  if (facts === null || (facts.state !== 'working' && facts.state !== 'waiting')) {
    return null;
  }
  if (rootTurn?.kind === 'running') {
    return {
      state: 'working',
      phrase: livePhraseOf({ lastItem, project }),
      startedAt: leadClockStartOf({ view, rootTurn }),
    };
  }
  return {
    state: facts.state,
    phrase: waitingTextOf({ view }) ?? facts.phrase,
    startedAt: leadClockStartOf({ view, rootTurn }),
  };
};
