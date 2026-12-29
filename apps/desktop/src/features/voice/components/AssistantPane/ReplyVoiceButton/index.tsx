import { useMemo } from 'react';
import { IconButton } from '@goodboy/ui';
import { VolumeMute, VolumeUp } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../../store';
import { openSettings } from '../../../../settings/openSettings';
import { REPLY_VOICE_ROW } from '../../../../settings/replyVoiceRow';
import { isReplyVoiceOn } from '../../../reply/isReplyVoiceOn';
import { replyVoicesOfferedOf } from '../../../reply/replyVoicesOfferedOf';
import { isOffered } from '../../../../../shared/platform/isOffered';

export const ReplyVoiceButton = () => {
  const voices = useAppStore((state) => state.voiceReplyVoices);
  const spoken = useAppStore((state) => state.voiceLanguage.spoken);
  const isSettingOn = useAppStore((state) => isReplyVoiceOn({ state }));
  const offered = useMemo(() => replyVoicesOfferedOf({ voices, spoken }), [voices, spoken]);
  if (offered.length === 0 || !isOffered({ thing: 'replyVoice' })) {
    return null;
  }
  const hasVoice = offered.some(({ model }) => model.state === 'ready');
  const isOn = isSettingOn && hasVoice;
  return (
    <IconButton
      icon={isOn ? VolumeUp : VolumeMute}
      label="Read answers aloud"
      variant="ghost"
      aria-pressed={isOn}
      onClick={() => {
        if (!hasVoice) {
          openSettings({ scope: 'app', section: 'voice', row: REPLY_VOICE_ROW });
          return;
        }
        void useAppStore.getState().setReplyVoice({ isOn: !isOn });
      }}
    />
  );
};
