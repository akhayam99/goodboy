import { Button } from '@goodboy/ui';
import { modelDownloadLineOf } from '../../meetings/copy/modelDownloadLineOf';
import { useModelStatus } from '../hooks/useModelStatus';
import { modelStatusLineOf, type ModelLineVariant } from '../modelStatusLineOf';

type Props = {
  readonly variant: ModelLineVariant;
};

export const ModelStatusLine = ({ variant }: Props) => {
  const { status, error, isBusy, retry, cancel } = useModelStatus();
  const line = modelStatusLineOf({ status, variant });
  if (line === null || status === null) {
    return null;
  }
  const onAction = line.action === 'cancel' ? cancel : retry;
  return (
    <div
      role="status"
      data-model-status={status.state}
      className="flex min-w-0 flex-col gap-1 text-meta"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className={line.tone === 'problem' ? 'text-foreground' : 'text-muted-foreground'}>
          {line.text}
        </span>
        {line.action === null || line.actionLabel === null ? null : (
          <Button size="xs" variant="quiet" isBusy={isBusy} onClick={() => void onAction()}>
            {line.actionLabel}
          </Button>
        )}
      </div>
      {variant === 'settings' && status.state === 'downloading' ? (
        <span className="text-faint-foreground">
          {modelDownloadLineOf({ modelName: status.model, sizeBytes: status.sizeBytes })}
        </span>
      ) : null}
      {error === null ? null : <span className="text-foreground">{error.message}</span>}
    </div>
  );
};
