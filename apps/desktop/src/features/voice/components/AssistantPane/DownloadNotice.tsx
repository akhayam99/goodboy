import { Button, Notice } from '@goodboy/ui';
import { useModelStatus } from '../../../../shared/hooks/useModelStatus';
import { modelStatusLineOf } from '../../../transcribe/modelStatusLineOf';

export const DownloadNotice = () => {
  const { status, error, isBusy, retry } = useModelStatus();
  const line = modelStatusLineOf({ status, variant: 'meeting' });
  if (status?.state === 'ready') {
    return (
      <Notice
        tone="info"
        placement="inline"
        role="status"
        title="The speech model is ready. Click the microphone to talk."
      />
    );
  }
  if (line !== null && line.action === 'retry') {
    return (
      <Notice
        tone={line.tone === 'problem' ? 'warning' : 'info'}
        placement="inline"
        role="status"
        title={line.text}
        body={error === null ? 'Typing works now.' : error.message}
        actions={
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
        }
      />
    );
  }
  const percent = line?.percent ?? null;
  const title =
    percent === null
      ? 'The speech model is downloading. Typing works now.'
      : `The speech model is downloading, ${percent} percent. Typing works now.`;
  return <Notice tone="info" placement="inline" role="status" title={title} />;
};
