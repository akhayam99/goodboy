import { Button } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import type { VoiceHistoryEntry } from '../../../../store/slices/voice/state';
import { NAMES } from '../../../../shared/utils/names';
import { historyActionOf } from '../../historyActionOf';
import { languageNameOf } from '../../languageNameOf';

type Props = {
  readonly entry: VoiceHistoryEntry;
  readonly ports: VoicePorts;
};

const TIME_FORMAT = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

export const EarlierRow = ({ entry, ports }: Props) => {
  const action = historyActionOf({ entry });
  const tag = entry.source === 'typed' ? 'Typed' : (entry.language ?? '').toUpperCase();
  const tagTitle =
    entry.source === 'typed' ? 'Typed' : (languageNameOf({ code: entry.language }) ?? tag);
  const target = { entryId: entry.id, ports };
  return (
    <li
      data-voice-history={entry.status}
      className="flex min-h-12 min-w-0 items-center gap-tight py-2"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-tight">
          <span className="min-w-0 truncate text-ui text-foreground">“{entry.said}”</span>
          {tag === '' ? null : (
            <span title={tagTitle} className="shrink-0 text-meta text-faint-foreground">
              {tag}
            </span>
          )}
        </span>
        <span className="truncate text-meta text-muted-foreground">{entry.outcome}</span>
      </span>
      <span className="w-20 shrink-0 text-right text-meta tabular-nums text-faint-foreground">
        {TIME_FORMAT.format(new Date(entry.createdAt))}
      </span>
      <span className="flex w-20 shrink-0 justify-end">
        {action === 'undo' ? (
          <Button
            variant="quiet"
            size="sm"
            aria-label={NAMES.undoVoiceCommand}
            onClick={() => void useAppStore.getState().undoHistoryEntry(target)}
          >
            Undo
          </Button>
        ) : null}
        {action === 'retry' ? (
          <Button
            variant="quiet"
            size="sm"
            aria-label={NAMES.retryVoiceCommand}
            onClick={() => void useAppStore.getState().retryHistoryEntry(target)}
          >
            Retry
          </Button>
        ) : null}
        {action === 'undone' ? (
          <span className="text-meta text-faint-foreground">Undone</span>
        ) : null}
      </span>
    </li>
  );
};
