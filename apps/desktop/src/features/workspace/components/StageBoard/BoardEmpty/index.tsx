import { Plus } from '@goodboy/ui/icons';
import { Button, EmptyState, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { dispatchWindowEvent } from '../../../../../shared/lib/dispatchWindowEvent';

export const BoardEmpty = () => (
  <div data-slot="board-empty" className="flex min-h-0 min-w-0 flex-1 flex-col">
    <EmptyState
      icon={CONCEPT_ICONS.board}
      title="No sessions yet"
      description="One goal, its agents and its branch."
      size="page"
      headingLevel={2}
      action={
        <Button size="md" onClick={() => dispatchWindowEvent({ name: 'goodboy:new-session' })}>
          <Plus size={ICON_SIZE.control} aria-hidden />
          New session
        </Button>
      }
    />
  </div>
);
