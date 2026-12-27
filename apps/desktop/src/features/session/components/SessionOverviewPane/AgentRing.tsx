import { ICON_SIZE, Ring, type RingProps } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { agentKindPalette, classifyAgent } from '../../agent-kind';
import type { SpineState } from '../../timeline/sessionSpineTypes';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly state: SpineState;
};

const RING_PX = 22;

const RING_OF: Readonly<Record<SpineState, Pick<RingProps, 'tone' | 'fraction'>>> = {
  done: { tone: 'success', fraction: 1 },
  running: { tone: 'info', fraction: null },
  failed: { tone: 'danger', fraction: 1 },
  timedOut: { tone: 'danger', fraction: 1 },
  refused: { tone: 'danger', fraction: 1 },
  needsYou: { tone: 'warning', fraction: 1 },
  needsApproval: { tone: 'warning', fraction: 1 },
  paused: { tone: 'warning', fraction: 1 },
  stopped: { tone: 'neutral', fraction: 1 },
  blocked: { tone: 'neutral', fraction: null },
  queued: { tone: 'neutral', fraction: null },
  skipped: { tone: 'neutral', fraction: null },
};

export const AgentRing = ({ sessionId, agentId, state }: Props) => {
  const kind = useAppStore((store) => {
    const agent = (store.sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId);
    return agent === undefined
      ? 'generic'
      : classifyAgent({ agent, override: store.agentKindOverride[agentId] ?? null });
  });
  const { icon: Icon } = agentKindPalette({ kind });
  return (
    <span aria-hidden data-agent-ring={state} className="flex shrink-0">
      <Ring size={RING_PX} isIndeterminate={state === 'running'} {...RING_OF[state]}>
        <Icon size={ICON_SIZE.mark} className="text-muted-foreground" />
      </Ring>
    </span>
  );
};
