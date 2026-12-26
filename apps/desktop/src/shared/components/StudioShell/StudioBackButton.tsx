import { ArrowLeft } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly onBack: () => void;
};

export const StudioBackButton = ({ onBack }: Props) => (
  <Button variant="quiet" size="xs" isFlush onClick={onBack} className="shrink-0">
    <ArrowLeft size={ICON_SIZE.control} aria-hidden className="shrink-0" />
    <span className="truncate">Back to app</span>
    <span aria-hidden className="shrink-0 text-chip text-faint-foreground">
      Esc
    </span>
  </Button>
);
