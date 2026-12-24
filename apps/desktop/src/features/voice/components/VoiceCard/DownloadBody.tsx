import { useEffect } from 'react';
import { Button } from '@goodboy/ui';
import { useModelStatus } from '../../../../shared/hooks/useModelStatus';
import { useAppStore } from '../../../../store';
import { modelStatusLineOf } from '../../../transcribe/modelStatusLineOf';
import { downloadTitleOf } from '../../downloadTitleOf';

export const DownloadBody = () => {
  const { status, error, isBusy, retry } = useModelStatus();
  const line = modelStatusLineOf({ status, variant: 'meeting' });
  const title = downloadTitleOf({ status, line });
  const isReady = status?.state === 'ready';
  useEffect(() => {
    if (isReady) {
      useAppStore.getState().setVoiceMic({ mic: 'ready' });
      useAppStore.getState().voiceListenTell({ note: { text: title, isFault: false } });
    }
  }, [isReady, title]);
  return (
    <div className="flex min-w-0 flex-col items-start gap-default">
      <p className="line-clamp-3 text-prose text-foreground">
        {error === null ? title : error.message}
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
