import { Button } from '@goodboy/ui';

type Props = {
  readonly count: number;
  readonly what: string;
  readonly onShow: () => void;
};

export const NoteMore = ({ count, what, onShow }: Props) => (
  <div className="flex h-8 items-center gap-tight px-2">
    <span aria-hidden className="w-6 shrink-0" />
    <Button
      variant="quiet"
      size="xs"
      isFlush
      aria-label={`Show ${count} more ${what}`}
      onClick={onShow}
    >
      {count} more
    </Button>
  </div>
);
