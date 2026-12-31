import { Button, FieldError } from '@goodboy/ui';
import { useId } from 'react';
import { NAMES } from '../../../../../../shared/utils/names';

type Props = {
  readonly error: string | null;
  readonly isDisabled: boolean;
  readonly onRetry: () => void;
};

export const LookFailed = ({ error, isDisabled, onRetry }: Props) => {
  const errorId = useId();
  return (
    <div className="flex min-w-0 items-center justify-between gap-tight">
      <FieldError id={errorId} error={error} />
      <Button variant="ghost" size="sm" disabled={isDisabled} onClick={onRetry}>
        {NAMES.retry}
      </Button>
    </div>
  );
};
