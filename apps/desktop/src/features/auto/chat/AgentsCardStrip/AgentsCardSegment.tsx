import { useContext } from 'react';
import type { EstimateKey } from '@goodboy/core/estimates';
import type { AgentId } from '@goodboy/types';
import { cn, prefersReducedMotion, tintClasses, type Tone } from '@goodboy/ui';
import { agentKindPalette, type AgentKind } from '../../../session/agent-kind';
import { WorkTimeContext } from '../../../workTreeModel/workTimeSource';
import type { AgentRowState } from '../agentRowStateOf';
import { AgentsCardLinkContext } from '../AgentsCardLinkContext';
import { agentRunFractionOf } from '../agentRunFractionOf';

export type AgentsCardSegmentSpec = Readonly<{
  key: string;
  state: AgentRowState;
  role: AgentKind;
  agentId: AgentId;
  estimateKey: EstimateKey | null;
}>;

type Props = {
  readonly segment: AgentsCardSegmentSpec;
};

type ToneParams = {
  readonly state: AgentRowState;
};

const BASE_OPACITY: Readonly<Record<AgentRowState, string>> = {
  running: 'opacity-25',
  queued: 'opacity-20',
  stopped: 'opacity-20',
  needsYou: '',
  done: '',
  failed: '',
};

const troubleToneOf = ({ state }: ToneParams): Tone | null => {
  if (state === 'needsYou') {
    return 'warning';
  }
  if (state === 'failed') {
    return 'danger';
  }
  return state === 'stopped' ? 'neutral' : null;
};

export const AgentsCardSegment = ({ segment }: Props) => {
  const { key, state, role, agentId, estimateKey } = segment;
  const source = useContext(WorkTimeContext);
  const { linkedId, link } = useContext(AgentsCardLinkContext);
  const trouble = troubleToneOf({ state });
  const fill = trouble === null ? agentKindPalette({ kind: role }).bg : tintClasses(trouble).dot;
  const fraction =
    state === 'running' ? agentRunFractionOf({ agentId, estimateKey, source }) : null;
  const isSolid = state === 'done' || state === 'needsYou' || state === 'failed';
  const isPulsing = state === 'running' && fraction === null;
  const solid = isSolid ? 1 : (fraction ?? 0);
  const isThin = state === 'queued' || state === 'stopped';
  const isMoving = !prefersReducedMotion();
  const isLinked = linkedId === key;
  const isDimmed = linkedId !== null && !isLinked;
  return (
    <span
      data-segment-hit={key}
      data-linked={isLinked}
      onMouseEnter={() => link({ id: key })}
      onMouseLeave={() => link({ id: null })}
      className={cn(
        "relative flex min-w-1 flex-1 items-center before:absolute before:inset-x-0 before:-inset-y-2 before:content-['']",
        isDimmed ? 'opacity-40' : '',
      )}
    >
      <span
        data-segment={state}
        data-role={role}
        data-hue={role}
        data-tone={trouble ?? ''}
        data-thin={isThin}
        data-fill={Math.round(solid * 100)}
        className={cn(
          'relative min-w-1 flex-1 overflow-hidden rounded-full',
          isThin ? 'h-0.5 self-center' : 'h-1',
        )}
      >
        <span
          data-segment-base=""
          data-pulse={isPulsing}
          data-translucent={BASE_OPACITY[state] !== ''}
          className={cn(
            'absolute inset-0',
            fill,
            BASE_OPACITY[state],
            isPulsing ? 'motion-safe:animate-soft-pulse' : '',
          )}
        />
        {solid > 0 && !isSolid ? (
          <span
            data-segment-solid=""
            data-animated={isMoving}
            style={{ width: `${solid * 100}%` }}
            className={cn(
              'absolute inset-y-0 left-0',
              fill,
              isMoving ? 'transition-[width] duration-500 ease-enter' : '',
            )}
          />
        ) : null}
      </span>
    </span>
  );
};
