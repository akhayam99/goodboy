import { ArrowRight } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly text: string;
  readonly actionLabel: string;
  readonly onAction: () => void;
};

export const SeeAlsoLine = ({ text, actionLabel, onAction }: Props) => (
  <div
    data-see-also=""
    className="flex min-w-0 flex-wrap items-center gap-x-2 text-meta text-muted-foreground"
  >
    <span className="min-w-0">{text}</span>
    <Button variant="ghost" size="xs" onClick={onAction}>
      {actionLabel}
      <ArrowRight size={ICON_SIZE.row} aria-hidden />
    </Button>
  </div>
);
