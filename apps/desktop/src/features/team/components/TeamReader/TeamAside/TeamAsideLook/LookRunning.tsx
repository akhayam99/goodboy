import { Button, ICON_SIZE, StatusDot } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import { useElapsedMs } from '../../../../../../shared/hooks/useElapsedMs';
import { NAMES } from '../../../../../../shared/utils/names';
import { formatDuration } from '../../../../../../shared/utils/time/formatDuration';
import { actionIntentOf } from '../../../../../actions/actionIntentOf';
import type { BugLook } from '../../../../bug/bugLookTypes';
import { lookNoteOf } from '../../../../bug/lookNoteOf';
import type { TeamChatTurn } from '../../../../work/teamChatTypes';
import { LookSent } from './LookSent';

type Props = {
  readonly turn: Pick<TeamChatTurn, 'sources' | 'reading'>;
  readonly look: Pick<BugLook, 'startedAt' | 'account'>;
  readonly isPublic: boolean;
  readonly onStop: () => void;
};

const STOP_INTENT = actionIntentOf({ verb: NAMES.stop });

export const LookRunning = ({
  turn: { sources, reading },
  look: { startedAt, account },
  isPublic,
  onStop,
}: Props) => {
  const elapsedMs = useElapsedMs({
    isRunning: true,
    startedAt: new Date(startedAt).toISOString(),
  });
  const elapsed = elapsedMs === null ? null : formatDuration({ durationMs: elapsedMs });
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <ul aria-label="What was read" className="flex min-w-0 flex-col gap-1">
        {sources.map(({ key, label, read }) => (
          <li
            key={key}
            className="grid min-w-0 grid-cols-[16px_minmax(0,1fr)] items-center gap-tight text-ui text-muted-foreground"
          >
            <span className="flex justify-center">
              {read === 'none' ? (
                <StatusDot tone="neutral" size="sm" ariaLabel="Not read" />
              ) : (
                <Check size={ICON_SIZE.row} aria-label="Read" className="text-success" />
              )}
            </span>
            <span className="min-w-0 truncate">
              {read === 'none' ? `${label}, not read` : label}
            </span>
          </li>
        ))}
      </ul>
      <div className="grid min-w-0 grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-tight">
        <span className="flex justify-center">
          <StatusDot tone="info" size="sm" pulsing ariaLabel="Running" />
        </span>
        <span className="flex min-w-0 items-baseline gap-tight">
          <span role="status" className="min-w-0 truncate text-ui text-foreground">
            {reading}
          </span>
          {elapsed === null ? null : (
            <span className="shrink-0 text-meta tabular-nums text-muted-foreground">{elapsed}</span>
          )}
        </span>
        <Button variant="ghost" size="sm" intent={STOP_INTENT} onClick={onStop}>
          {NAMES.stop}
        </Button>
      </div>
      <span className="min-w-0 break-words text-meta text-muted-foreground">
        {lookNoteOf({ account, isPublic })}
      </span>
      {account === null ? null : <LookSent account={account} />}
    </div>
  );
};
