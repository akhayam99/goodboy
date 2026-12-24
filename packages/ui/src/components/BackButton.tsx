import { ArrowLeft } from '../icons';
import { ICON_SIZE } from '../iconSize';
import { Button } from './Button';
import { Skeleton } from './Skeleton';

type Props = {
  readonly word: string | null;
  readonly onBack: () => void;
};

export const BackButton = ({ word, onBack }: Props) => {
  const label = word ?? <Skeleton className="h-3 w-12 rounded-sm" />;
  return (
    <Button
      variant="quiet"
      size="sm"
      isFlush
      data-slot="back"
      disabled={word === null}
      aria-label={word === null ? 'Back' : `Back to ${word}`}
      className="max-w-40 shrink-0"
      onClick={onBack}
    >
      <ArrowLeft size={ICON_SIZE.control} aria-hidden className="shrink-0" />
      <span className="min-w-0 truncate">{label}</span>
    </Button>
  );
};
