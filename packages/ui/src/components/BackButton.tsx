import { ArrowLeft } from '../icons';
import { ICON_SIZE } from '../iconSize';
import { Button } from './Button';
import { Skeleton } from './Skeleton';

type Props = {
  readonly word: string | null;
  readonly onBack: () => void;
};

export const BackButton = ({ word, onBack }: Props) => {
  const label = word === null ? <Skeleton className="h-3 w-20 rounded-sm" /> : `Back to ${word}`;
  return (
    <Button
      variant="quiet"
      size="sm"
      isFlush
      data-slot="back"
      disabled={word === null}
      aria-label={word === null ? 'Back' : `Back to ${word}`}
      className="h-6 min-w-0 max-w-full"
      onClick={onBack}
    >
      <ArrowLeft size={ICON_SIZE.control} aria-hidden className="shrink-0" />
      <span className="min-w-0 truncate">{label}</span>
    </Button>
  );
};
