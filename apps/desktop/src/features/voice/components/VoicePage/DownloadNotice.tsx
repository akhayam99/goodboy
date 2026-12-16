import { Notice } from '@goodboy/ui';
import { useModelStatus } from '../../../../shared/hooks/useModelStatus';
import { modelStatusLineOf } from '../../../transcribe/modelStatusLineOf';

export const DownloadNotice = () => {
  const { status } = useModelStatus();
  const percent = modelStatusLineOf({ status, variant: 'meeting' })?.percent ?? null;
  const title =
    percent === null
      ? 'The speech model is downloading. Typing works now.'
      : `The speech model is downloading, ${percent} percent. Typing works now.`;
  return <Notice tone="info" placement="inline" role="status" title={title} />;
};
