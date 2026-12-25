import { ThemedScene } from '../../u37/ThemedScene';
import { BoardShellScene } from '../../BoardShellScene';
import { installAssistantScene } from './assistantSeed';
import { seedReplyVoice } from './replyVoiceSeeds';

type Props = {
  readonly isOn: boolean;
  readonly theme: 'light' | 'dark';
};

const seedOn = (): void => {
  installAssistantScene({ variant: 'conversation' });
  seedReplyVoice({ seed: 'ready', isOn: true });
};

const seedOff = (): void => {
  installAssistantScene({ variant: 'conversation' });
  seedReplyVoice({ seed: 'ready', isOn: false });
};

export const ReplyVoiceHeadScene = ({ isOn, theme }: Props) => (
  <ThemedScene theme={theme}>
    <BoardShellScene afterSeed={isOn ? seedOn : seedOff} />
  </ThemedScene>
);
