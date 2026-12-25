import { Button, Notice } from '@goodboy/ui';
import { useModelStatus } from '../../../../shared/hooks/useModelStatus';
import { modelStatusLineOf } from '../../../transcribe/modelStatusLineOf';
import { downloadTitleOf } from '../../downloadTitleOf';

export const DownloadNotice = () => {
  const { status, error, isBusy, retry } = useModelStatus();
  const line = modelStatusLineOf({ status, variant: 'meeting' });
  const title = downloadTitleOf({ status, line });
  if (line !== null && line.action === 'retry') {
    return (
      <Notice
        tone={line.tone === 'problem' ? 'warning' : 'info'}
        placement="inline"
        role="status"
        title={title}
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
  return <Notice tone="info" placement="inline" role="status" title={title} />;
};
