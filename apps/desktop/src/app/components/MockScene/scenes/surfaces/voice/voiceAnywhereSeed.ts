import { useAppStore } from '../../../../../../store';

export const installVoiceAnywhere = (): void => {
  useAppStore.setState({
    voiceMic: 'listening',
    voiceLevel: 0.6,
    voiceHeard: {
      id: 'heard-anywhere',
      captureId: 'capture-anywhere',
      said: 'allow Lead to run',
      pendingWords: 2,
      source: 'voice',
      language: 'en',
      verdict: 'listening',
      error: null,
    },
    voicePlan: null,
  });
};
