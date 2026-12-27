import { cn, StatusDot, tintClasses } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { sessionTitle } from '../../../shared/utils/sessionTitle';
import { formatDuration } from '../../../shared/utils/time/formatDuration';
import { STAGE_TONE } from '../../session/session-stage';
import { CardWorkers, useCardWorkers, useFleetPhrase } from '../../workspace/cardSurfaces';
import { HomeRow } from './HomeRow';
import { openSessionPlace } from '../openSessionPlace';
import { LONG_RUNNING_MS } from '../reads/longRunningMs';
import { runningSinceOf } from '../reads/runningSinceOf';

type Props = {
  readonly session: Session;
  readonly now: number;
};

const MINUTE_MS = 60_000;

export const WorkRow = ({ session, now }: Props) => {
  const sessionId = session.id;
  const since = useAppStore((state) => runningSinceOf({ state, sessionId }));
  const phrase = useFleetPhrase({ sessionId });
  const { role, providers } = useCardWorkers({ sessionId, isShown: true });
  const title = sessionTitle({ session });
  const elapsedMs = since === null ? null : Math.max(0, now - since);
  const words = [role, phrase].filter((part) => part !== null).join(', ');
  return (
    <HomeRow
      lead={<StatusDot tone={STAGE_TONE.running} size="sm" pulsing />}
      title={title}
      meta={
        words === '' && providers.length === 0 ? null : (
          <>
            <CardWorkers providers={providers} />
            <span className="min-w-0 truncate">{words}</span>
          </>
        )
      }
      label={`Open ${title}, at work`}
      onOpen={() => openSessionPlace({ sessionId })}
      aside={
        elapsedMs === null || elapsedMs < MINUTE_MS ? null : (
          <span className={cn(elapsedMs >= LONG_RUNNING_MS && tintClasses('warning').text)}>
            {formatDuration({ durationMs: Math.floor(elapsedMs / MINUTE_MS) * MINUTE_MS })}
          </span>
        )
      }
    />
  );
};
