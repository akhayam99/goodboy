import { Button, FLOATING_SURFACE, KeyHint, OptionalTooltip, cn } from '@goodboy/ui';
import { REVIEW_BULK_LABEL, acceptedLine } from '../../reviewBulkCopy';

type Props = {
  readonly count: number;
  readonly hint: string;
  readonly isBusy: boolean;
  readonly folderWait: string | null;
  readonly onUndo: () => void;
};

export const BulkUndoBar = ({ count, hint, isBusy, folderWait, onUndo }: Props) => (
  <div
    role="status"
    className={cn(
      FLOATING_SURFACE,
      'flex max-w-full items-center gap-2 py-1 pl-3 pr-1 motion-safe:animate-studio-in',
    )}
  >
    <span className="whitespace-nowrap text-ui tabular-nums text-foreground">
      {acceptedLine({ count })}
    </span>
    <OptionalTooltip content={folderWait}>
      <Button
        size="sm"
        variant="ghost"
        isBusy={isBusy}
        disabled={folderWait !== null}
        onClick={onUndo}
      >
        {REVIEW_BULK_LABEL.undo}
        <KeyHint keys={hint} />
      </Button>
    </OptionalTooltip>
  </div>
);
