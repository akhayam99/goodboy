import type { Agent, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { lastToolOf } from '../../chat/utils/lastToolOf';
import { livePhraseOf } from '../../chat/utils/livePhraseOf';
import type { TranscriptItem } from '../../chat/utils/transcript-items';
import { autoTreeLive } from '../../live-state/adapters/autoTreeLive';
import type { TailState } from '../../live-state/tailFacts';
import { openRoleNouns } from '../openRoleNouns';
import { areAgentRowsLiveOf } from './areAgentRowsLiveOf';
import { DECIDING_TEXT, waitingTextOf } from './waitingTextOf';

type Params = {
  readonly view: AutoTreeView;
  readonly rootTurn: TurnState | null;
  readonly rootAgent: Pick<Agent, 'status' | 'stoppedBy' | 'stoppedAt'>;
  readonly lastItem: TranscriptItem | undefined;
  readonly project: string | null;
  readonly isPromptTaken?: boolean;
  readonly isRunAsking?: boolean;
};

export type AutoLiveRowFacts = Readonly<{
  state: Extract<TailState, 'working' | 'waiting'>;
  phrase: string;
}>;

export const autoLiveRowOf = ({
  view,
  rootTurn,
  rootAgent,
  lastItem,
  project,
  isPromptTaken = false,
  isRunAsking = false,
}: Params): AutoLiveRowFacts | null => {
  if (view.tree.phase === 'stopping') {
    return null;
  }
  if (isPromptTaken && rootTurn?.kind !== 'running') {
    return { state: 'working', phrase: DECIDING_TEXT };
  }
  if (
    isRunAsking &&
    view.tree.phase === 'waiting' &&
    rootTurn?.kind !== 'running' &&
    openRoleNouns({ delegations: view.delegations }).length === 0
  ) {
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
    return { state: 'working', phrase: livePhraseOf({ lastItem, project }) };
  }
  if (view.tree.phase !== 'deciding' && areAgentRowsLiveOf({ view })) {
    return null;
  }
  return { state: facts.state, phrase: waitingTextOf({ view }) ?? facts.phrase };
};
