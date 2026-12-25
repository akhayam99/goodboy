import { Notice } from '@goodboy/ui';
import type { VoiceMic } from '../../../../store/slices/voice/state';
import { MicSettingsButton } from '../MicSettingsButton';
import { DownloadNotice } from './DownloadNotice';

type Props = {
  readonly mic: VoiceMic;
};

export const MicNotice = ({ mic }: Props) => {
  if (mic === 'blocked') {
    return (
      <Notice
        tone="warning"
        placement="inline"
        role="status"
        title="macOS is blocking the microphone. Allow it in System Settings, Privacy, Microphone."
        body="Typing works now."
        actions={<MicSettingsButton />}
      />
    );
  }
  if (mic === 'downloading') {
    return <DownloadNotice />;
  }
  return null;
};
