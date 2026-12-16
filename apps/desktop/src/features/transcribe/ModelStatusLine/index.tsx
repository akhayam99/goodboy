import { Button } from '@goodboy/ui';
import { useModelStatus } from '../../../shared/hooks/useModelStatus';
import { modelStatusLineOf } from '../modelStatusLineOf';

export const ModelStatusLine = () => {
  const { status, error, isBusy, retry } = useModelStatus();
  const line = modelStatusLineOf({ status, variant: 'meeting' });
  if (line === null || status === null) {
    return null;
  }
  return (
    <div
      role="status"
      data-model-status={status.state}
      className="flex min-w-0 flex-col gap-tight text-meta"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <span className={line.tone === 'problem' ? 'text-foreground' : 'text-muted-foreground'}>
          {line.text}
        </span>
        {line.action === null || line.actionLabel === null ? null : (
          <Button size="xs" variant="quiet" isBusy={isBusy} onClick={() => void retry()}>
            {line.actionLabel}
          </Button>
        )}
      </div>
      {error === null ? null : <span className="text-foreground">{error.message}</span>}
    </div>
  );
};
