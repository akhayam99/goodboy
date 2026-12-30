import { Button, DrawerBackLink, ICON_SIZE, IconButton } from '@goodboy/ui';
import { Eye, X } from '@goodboy/ui/icons';

type Props = {
  readonly backLabel: string;
  readonly canClear: boolean;
  readonly onClear: () => void;
  readonly onClose: () => void;
};

export const TeamAsideHead = ({ backLabel, canClear, onClear, onClose }: Props) => (
  <div className="flex min-w-0 shrink-0 flex-col">
    <div className="min-w-0 @min-[720px]/team:hidden">
      <DrawerBackLink back={{ label: backLabel, onBack: onClose }} />
    </div>
    <div className="flex min-h-12 min-w-0 shrink-0 items-center justify-between gap-default px-default">
      <span className="flex min-w-0 items-center gap-tight">
        <Eye size={ICON_SIZE.control} aria-hidden className="shrink-0 text-muted-foreground" />
        <h2 className="min-w-0 text-ui text-foreground">Only you see this</h2>
      </span>
      <span className="flex shrink-0 items-center gap-0.5">
        {canClear ? (
          <Button variant="quiet" size="sm" onClick={onClear}>
            Clear
          </Button>
        ) : null}
        <span className="flex @max-[720px]/team:hidden">
          <IconButton icon={X} label="Close" onClick={onClose} />
        </span>
      </span>
    </div>
  </div>
);
