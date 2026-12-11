import type { PointerEvent } from 'react';
import { cn, IconButton } from '@goodboy/ui';
import { GripVertical } from '@goodboy/ui/icons';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { noteStageRefusal } from '../../../../shared/navigation/noteStageRefusal';
import { stageMoveKeyOf } from './stageMoveKeyOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId;
  readonly title: string;
  readonly isShown: boolean;
  readonly onDragStart: (event: PointerEvent<HTMLElement>) => void;
};

export const StageCellGrip = ({ workspaceId, sessionId, title, isShown, onDragStart }: Props) => {
  const moveStageCell = useAppStore((state) => state.moveStageCell);
  return (
    <div className="pointer-events-none absolute left-1/2 top-0 z-10 flex -translate-x-1/2 justify-center">
      <IconButton
        icon={GripVertical}
        size="xs"
        label={`Move ${title}`}
        tooltip="Drag to move, arrow keys swap places"
        aria-roledescription="movable pane"
        data-pane-grip=""
        onPointerDown={onDragStart}
        onKeyDown={(event) => {
          const isModified = event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
          const side = isModified ? null : stageMoveKeyOf({ key: event.key });
          if (side === null) {
            return;
          }
          event.preventDefault();
          void moveStageCell({ workspaceId, sessionId, side }).then((outcome) => {
            if (outcome.sentence !== null) {
              noteStageRefusal({ workspaceId, sentence: outcome.sentence });
            }
          });
        }}
        className={cn(
          'pointer-events-auto cursor-grab rotate-90 focus-visible:opacity-100',
          isShown ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  );
};
