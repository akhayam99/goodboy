import { useCallback } from 'react';
import { ThemedScene } from '../../u37/ThemedScene';
import { SettingsFrame } from '../../audit/SettingsFrame';
import { seedReplyVoice, type ReplyVoiceSeed } from './replyVoiceSeeds';

type Props = {
  readonly seed: ReplyVoiceSeed;
  readonly theme: 'light' | 'dark';
};

export const ReplyVoiceRowScene = ({ seed, theme }: Props) => {
  const seedRow = useCallback(() => seedReplyVoice({ seed, isOn: seed !== 'off' }), [seed]);
  return (
    <ThemedScene theme={theme}>
      <SettingsFrame focus={{ scope: 'app', section: 'voice' }} seed={seedRow} />
    </ThemedScene>
  );
};
