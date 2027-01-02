import { formatTokens, Tooltip } from '@goodboy/ui';
import type { Agent } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { activeUsageOf } from '../../activeUsageOf';
import { contextFillOf } from '../../contextFillOf';
import { memoryFillOf } from '../../memoryFillOf';
import { HeadDivider } from './HeadDivider';

type Props = {
  readonly agent: Agent;
};

export const HeadMemory = ({ agent }: Props) => {
  const telemetry = useAppStore((state) => state.sessionTelemetry[agent.sessionId] ?? EMPTY_ARRAY);
  const runIds = useAppStore((state) => state.agentRunHistory[agent.id]);
  const fill = memoryFillOf({
    fill: contextFillOf({ usage: activeUsageOf({ agent, runIds, telemetry }) }),
  });
  if (fill === null) {
    return null;
  }
  const text = `Memory ${Math.min(fill.percent, 100)}% full`;
  return (
    <>
      <HeadDivider />
      <Tooltip content={`${formatTokens(fill.tokens)} of ${formatTokens(fill.window)} tokens`}>
        <span data-head-memory="" className="shrink-0 tabular-nums">
          {text}
        </span>
      </Tooltip>
    </>
  );
};
