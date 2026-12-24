import { Button } from '@goodboy/ui';
import { useModelStatus } from '../../../../shared/hooks/useModelStatus';
import { modelStatusLineOf } from '../../../transcribe/modelStatusLineOf';
import { downloadTitleOf } from '../../downloadTitleOf';

export const DownloadBody = () => {
  const { status, error, isBusy, retry } = useModelStatus();
  const line = modelStatusLineOf({ status, variant: 'meeting' });
  return (
    <div className="flex min-w-0 flex-col items-start gap-default">
      <p className="line-clamp-3 text-prose text-foreground">
        {error === null ? downloadTitleOf({ status, line }) : error.message}
      </p>
      {line !== null && line.action === 'retry' ? (
        <Button
          variant="secondary"
          size="sm"
          isBusy={isBusy}
          onClick={() => {
            void retry();
          }}
        >
          {line.actionLabel}
        </Button>
      ) : null}
    </div>
  );
};
