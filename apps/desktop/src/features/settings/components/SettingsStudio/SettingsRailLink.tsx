import { ArrowRight } from '@goodboy/ui/icons';
import { FOCUS_RING, ICON_SIZE, SelectableRow, cn } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly sentence?: string;
  readonly onClick: () => void;
};

export const SettingsRailLink = ({ label, sentence, onClick }: Props) => (
  <SelectableRow
    selected={false}
    onClick={onClick}
    className={cn(
      'items-center gap-2 px-2 py-1 text-meta text-faint-foreground hover:text-foreground',
      FOCUS_RING,
      'motion-safe:transition-colors',
    )}
  >
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="truncate">{label}</span>
      {sentence === undefined ? null : (
        <span className="truncate text-faint-foreground">{sentence}</span>
      )}
    </span>
    <ArrowRight size={ICON_SIZE.row} aria-hidden className="shrink-0" />
  </SelectableRow>
);
