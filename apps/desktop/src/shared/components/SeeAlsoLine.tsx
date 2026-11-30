import { ArrowRight } from '@goodboy/ui/icons';
import { FOCUS_RING, ICON_SIZE, cn } from '@goodboy/ui';

type Props = {
  readonly text: string;
  readonly actionLabel: string;
  readonly onAction: () => void;
};

export const SeeAlsoLine = ({ text, actionLabel, onAction }: Props) => (
  <p
    data-see-also=""
    className="flex min-w-0 flex-wrap items-center gap-x-2 text-meta text-muted-foreground"
  >
    <span className="min-w-0">{text}</span>
    <button
      type="button"
      onClick={onAction}
      className={cn(
        'flex items-center gap-1 rounded-sm text-meta text-foreground underline decoration-border-soft underline-offset-3 hover:decoration-foreground',
        FOCUS_RING,
      )}
    >
      {actionLabel}
      <ArrowRight size={ICON_SIZE.row} aria-hidden />
    </button>
  </p>
);
