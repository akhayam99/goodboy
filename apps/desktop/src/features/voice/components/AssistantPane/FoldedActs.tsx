import { useState } from 'react';
import { Button, FoldLine } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import type { VoiceTurnEntry } from '../../../../store/slices/voice/state';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { canUndoWholeTurnOf } from '../../canUndoWholeTurnOf';
import { ActGlyph } from '../ActGlyph';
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
  const canUndo = canUndoWholeTurnOf({ turn });
  return (
    <FoldLine
      look="row"
      glyph={<ActGlyph status={turn.status === 'undone' ? 'undone' : 'done'} />}
      dataAttributes={{ 'data-assistant-acts': isOpen ? 'open' : 'folded' }}
      isOpen={isOpen}
      onSelect={() => setOpen((wasOpen) => !wasOpen)}
      body={<ActionList turnId={turn.id} stepIndexes={stepIndexes} ports={ports} />}
      actions={
        canUndo && !isOpen ? (
          <span data-step-action="">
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
        ) : null
      }
    >
      {isOpen ? `${stepIndexes.length} steps` : line}
    </FoldLine>
  );
};
