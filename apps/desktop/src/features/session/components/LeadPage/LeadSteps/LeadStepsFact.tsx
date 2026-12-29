import { useMemo } from 'react';
import { FactCard, FOCUS_RING, cn, tintClasses } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { useAskingAgentIds } from '../../../../../shared/hooks/useAskingAgentIds';
import { stepCountParts } from '../../../../auto/chat/stepCountParts';
import { tracePlanOf } from '../../../../auto/chat/trace/tracePlanOf';
import { traceSegmentsOf } from '../../../../auto/chat/trace/traceSegmentsOf';
import { HeadDivider } from '../../SessionHeadMeta/HeadDivider';
import { guideRunStepsOf } from './guideRunStepsOf';
import { planRunStepsOf } from './planRunStepsOf';
import { runStepsCardOf } from './runStepsCardOf';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
};

export const LeadStepsFact = ({ sessionId, view }: Props) => {
  const trace = useMemo(
    () => traceSegmentsOf({ view }).find((segment) => segment.model.isPlan)?.model ?? null,
    [view],
  );
  const agentIds = useMemo(
    () => trace?.nodes.flatMap((node) => node.card?.childAgentId ?? []) ?? [],
    [trace],
  );
  const askingIds = useAskingAgentIds({ sessionId, agentIds });
  const steps = useMemo(
    () =>
      trace === null
        ? guideRunStepsOf({ view })
        : planRunStepsOf({ trace, dropped: tracePlanOf({ view })?.dropped ?? [], askingIds }),
    [askingIds, trace, view],
  );
  const card = useMemo(() => (steps === null ? null : runStepsCardOf({ steps })), [steps]);
  if (steps === null || card === null) {
    return null;
  }
  return (
    <>
      <HeadDivider />
      <FactCard card={card} isTapOpen>
        <span
          tabIndex={0}
          data-run-steps=""
          className={cn('min-w-0 truncate rounded-sm tabular-nums', FOCUS_RING)}
        >
          <span className="@max-lg:hidden">{`${steps.heading}, `}</span>
          {stepCountParts({ counts: steps.counts }).map(({ key, text, tone }, index) => (
            <span key={key}>
              {index === 0 ? null : ', '}
              <span data-tone={tone} className={cn(tone !== 'neutral' && tintClasses(tone).text)}>
                {text}
              </span>
            </span>
          ))}
        </span>
      </FactCard>
    </>
  );
};
