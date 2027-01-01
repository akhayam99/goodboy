import { Button, Notice } from '@goodboy/ui';
import type { PublishFailure } from '../../../store/slices/bootstrap/publishProject/publishTypes';
import { publishFailureCopyOf } from './publishFailureCopyOf';

type Props = {
  readonly failure: PublishFailure;
  readonly name: string;
  readonly hasCreated: boolean;
  readonly isBusy: boolean;
  readonly onRetry: (() => void) | null;
};

export const PublishFailureNotice = ({ failure, name, hasCreated, isBusy, onRetry }: Props) => {
  const copy = publishFailureCopyOf({ failure, name, hasCreated });
  return (
    <Notice
      tone={failure.step === 'finish' || failure.step === 'head' ? 'warning' : 'danger'}
      placement="inline"
      role="alert"
      title={copy.title}
      body={copy.body}
      detail={copy.detail}
      actions={
        copy.canRetry && onRetry !== null ? (
          <Button type="button" variant="secondary" size="sm" isBusy={isBusy} onClick={onRetry}>
            Retry
          </Button>
        ) : undefined
      }
    />
  );
};
