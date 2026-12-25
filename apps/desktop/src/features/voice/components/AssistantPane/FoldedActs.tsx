import { useState } from 'react';
import { Button, ICON_SIZE, SelectableRow, cn } from '@goodboy/ui';
import { ChevronDown, ChevronRight } from '@goodboy/ui/icons';
import type { VoicePorts } from '../../../commands/voicePorts';
import type { VoiceTurnEntry } from '../../../../store/slices/voice/state';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { canUndoWholeTurnOf } from '../../canUndoWholeTurnOf';
import { ActGlyph } from '../ActGlyph';
import { FLUSH_ROW } from '../flushRow';
import { ActionList } from './ActionList';

type Props = {
  readonly turn: VoiceTurnEntry;
  readonly line: string;
  readonly stepIndexes: ReadonlyArray<number>;
  readonly ports: VoicePorts;
};

export const FoldedActs = ({ turn, line, stepIndexes, ports }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const [isOpen, setOpen] = useState(false);
  const Chevron = isOpen ? ChevronDown : ChevronRight;
  const canUndo = canUndoWholeTurnOf({ turn });
  return (
    <div
      data-assistant-acts={isOpen ? 'open' : 'folded'}
      className="flex min-w-0 flex-col gap-tight"
    >
      <div className="flex min-w-0 items-start gap-tight text-ui">
        <ActGlyph status={turn.status === 'undone' ? 'undone' : 'done'} />
        <SelectableRow
          selected={false}
          isExpanded={isOpen}
          onClick={() => setOpen((wasOpen) => !wasOpen)}
          className={cn(FLUSH_ROW, 'w-auto min-w-0 flex-1 items-start gap-1')}
        >
          <span className="line-clamp-2 min-w-0 break-words">
            {isOpen ? `${stepIndexes.length} steps` : line}
          </span>
          <span className="flex h-[1lh] shrink-0 items-center">
            <Chevron size={ICON_SIZE.row} aria-hidden />
          </span>
        </SelectableRow>
        {canUndo && !isOpen ? (
          <span data-step-action="" className="flex h-[1lh] shrink-0 items-center">
            <Button
              variant="quiet"
              size="sm"
              isFlush
              aria-label={NAMES.undoVoiceCommand}
              isBusy={pendingKeys.has(turn.id)}
              onClick={() => {
                void run({
                  key: turn.id,
                  failureTitle: NAMES.undoVoiceCommand,
                  task: () => useAppStore.getState().undoHistoryEntry({ entryId: turn.id, ports }),
                });
              }}
            >
              Undo
            </Button>
          </span>
        ) : null}
      </div>
      {isOpen ? (
        <div className="pl-6">
          <ActionList turnId={turn.id} stepIndexes={stepIndexes} ports={ports} />
        </div>
      ) : null}
    </div>
  );
};
