import { Button, ICON_SIZE } from '@goodboy/ui';
import { NotebookText } from '@goodboy/ui/icons';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly dueCount: number;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

export const CalendarNotes = ({ dueCount, isOpen, onToggle }: Props) => (
  <Button size="xs" variant="quiet" aria-expanded={isOpen} onClick={onToggle}>
    <NotebookText size={ICON_SIZE.row} aria-hidden />
    {NAMES.yourList}
    {dueCount > 0 ? (
      <span data-notes-count="" className="tabular-nums text-warning">
        {dueCount}
      </span>
    ) : null}
  </Button>
);
