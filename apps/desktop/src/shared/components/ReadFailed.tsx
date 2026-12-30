import { useId } from 'react';
import { Button, FieldError } from '@goodboy/ui';

type Props = {
  readonly text: string;
  readonly onRetry: () => void;
};

export const ReadFailed = ({ text, onRetry }: Props) => {
  const id = useId();
  return (
    <div className="flex min-w-0 items-center justify-between gap-tight">
      <FieldError id={id} error={text} />
      <Button variant="ghost" size="xs" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
};
