import { ArchiveRestore } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly onRestore: () => void;
};

export const ChatArchivedBanner = ({ onRestore }: Props) => (
  <div
    role="status"
    className="flex min-w-0 items-center gap-tight text-meta text-muted-foreground"
  >
    <span className="min-w-0 flex-1 truncate">Archived. Sending a message restores it.</span>
    <Button variant="ghost" size="sm" onClick={onRestore}>
      <ArchiveRestore size={ICON_SIZE.row} aria-hidden />
      Restore
    </Button>
  </div>
);
