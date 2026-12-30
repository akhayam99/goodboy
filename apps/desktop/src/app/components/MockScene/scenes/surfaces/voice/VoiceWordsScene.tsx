import { useCallback } from 'react';
import { ThemedScene } from '../../u37/ThemedScene';
import { SettingsFrame } from '../../audit/SettingsFrame';
import { seedVoiceWords, type VoiceWordsSeed } from './voiceWordsSeed';

type Props = {
  readonly seed: VoiceWordsSeed;
  readonly theme: 'light' | 'dark';
};

export const VoiceWordsScene = ({ seed, theme }: Props) => {
  const seedWords = useCallback(() => seedVoiceWords({ seed }), [seed]);
  return (
    <ThemedScene theme={theme}>
      <SettingsFrame focus={{ scope: 'app', section: 'voice' }} seed={seedWords} />
    </ThemedScene>
  );
};
