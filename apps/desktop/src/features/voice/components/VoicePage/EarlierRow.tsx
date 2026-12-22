import { Fragment } from 'react';
import { Button } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { BEFORE_GROUP, earlierGroupOf } from '../../earlierGroupOf';
import { historyActionOf } from '../../historyActionOf';
import { useVoiceTurn } from '../../hooks/useVoiceTurn';
import { EarlierGroupLine } from './EarlierGroupLine';
import { VoiceTag } from '../VoiceTag';

type Props = {
  readonly id: string;
  readonly previousId: string | null;
  readonly ports: VoicePorts;
};

export const EarlierRow = ({ id, previousId, ports }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const entry = useVoiceTurn({ id });
  const isNewGroup = useAppStore((state) => {
    const here = earlierGroupOf({ turn: state.voiceTurns[id] });
    const before =
      previousId === null ? null : earlierGroupOf({ turn: state.voiceTurns[previousId] });
    return here !== before;
  });
  if (entry === undefined) {
    return null;
  }
  const action = historyActionOf({ entry });
  const isBusy = pendingKeys.has(entry.id);
  const target = { entryId: entry.id, ports };
  return (
    <Fragment>
      {isNewGroup ? (
        <EarlierGroupLine
          at={entry.createdAt}
          isBefore={earlierGroupOf({ turn: entry }) === BEFORE_GROUP}
        />
      ) : null}
      <li
        data-voice-history={entry.status}
        className="flex min-h-12 min-w-0 items-center gap-tight py-2"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-tight">
            <span className="min-w-0 truncate text-ui text-foreground">“{entry.said}”</span>
            <VoiceTag source={entry.source} language={entry.languages[0] ?? null} />
          </span>
          <span className="truncate text-meta text-muted-foreground">{entry.outcome}</span>
        </span>
        <span className="w-20 shrink-0 text-right text-meta tabular-nums text-faint-foreground">
          {formatClock({ at: entry.createdAt })}
        </span>
        <span className="flex w-20 shrink-0 justify-end">
          {action === 'undo' ? (
            <Button
              variant="quiet"
              size="sm"
              aria-label={NAMES.undoVoiceCommand}
              isBusy={isBusy}
              onClick={() => {
                void run({
                  key: entry.id,
                  failureTitle: NAMES.undoVoiceCommand,
                  task: () => useAppStore.getState().undoHistoryEntry(target),
                });
              }}
            >
              Undo
            </Button>
          ) : null}
          {action === 'retry' ? (
            <Button
              variant="quiet"
              size="sm"
              aria-label={NAMES.retryVoiceCommand}
              isBusy={isBusy}
              onClick={() => {
                void run({
                  key: entry.id,
                  failureTitle: NAMES.retryVoiceCommand,
                  task: () => useAppStore.getState().retryHistoryEntry(target),
                });
              }}
            >
              Retry
            </Button>
          ) : null}
          {action === 'undone' ? (
            <span className="text-meta text-faint-foreground">Undone</span>
          ) : null}
        </span>
      </li>
    </Fragment>
  );
};
