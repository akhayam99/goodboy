import { Button } from '@goodboy/ui';

type Props = {
  readonly count: number;
  readonly what: string;
  readonly onShow: () => void;
};

export const NoteMore = ({ count, what, onShow }: Props) => (
  <div className="flex h-8 items-center pl-8">
    <Button variant="quiet" size="xs" aria-label={`Show ${count} more ${what}`} onClick={onShow}>
      {count} more
    </Button>
  </div>
);
