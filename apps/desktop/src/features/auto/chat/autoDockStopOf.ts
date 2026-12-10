import type { Agent, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { NAMES } from '../../../shared/utils/names';
import type { ConversationShow, ConversationStop } from '../../../shared/types/conversationStop';
import { autoTreeLive } from '../../live-state/adapters/autoTreeLive';
import { autoGlanceOf } from '../glance/autoGlanceOf';
import type { TraceNow } from './trace/traceNowOf';

type Params = {
  readonly view: AutoTreeView;
  readonly rootTurn: TurnState | null;
  readonly rootAgent: Pick<Agent, 'status' | 'stoppedBy' | 'stoppedAt'>;
  readonly isStopping: boolean;
  readonly stop: () => void;
  readonly now?: TraceNow | null;
  readonly showTrace?: () => void;
  readonly extras?: ReadonlyArray<ConversationShow>;
};

export const autoDockStopOf = ({
  view,
  rootTurn,
  rootAgent,
  isStopping,
  stop,
  now = null,
  showTrace,
  extras = [],
}: Params): ConversationStop | null => {
  const facts = autoTreeLive({ view, rootTurn, rootAgent, lastTool: null, project: null });
  const isTreeStopping = isStopping || view.tree.phase === 'stopping';
  if (!isTreeStopping && facts?.actions.some((action) => action.id === 'stopAuto') !== true) {
    return null;
  }
  const glance = autoGlanceOf({ view, rootTurn });
  const isRootLive = rootTurn?.kind === 'running' || rootTurn?.kind === 'starting';
  const isAttention = facts?.state === 'paused' || facts?.state === 'failed';
  const liveSentence = isRootLive || (glance.isLive && !isAttention) ? glance.sentence : '';
  const isNowShown = now !== null && !isTreeStopping && !isAttention;
  return {
    label: NAMES.stopRun,
    phase: isTreeStopping ? 'stopping' : 'idle',
    sentence: isNowShown ? now.sentence : liveSentence,
    stop,
    ...(extras.length > 0 && { extras }),
    ...(isNowShown &&
      showTrace !== undefined && { show: { label: 'Show in chat', run: showTrace } }),
  };
};
