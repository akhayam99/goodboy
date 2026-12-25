import { useAppStore } from '../../../../../../store';
import { BoardShellScene } from '../../BoardShellScene';
import { ThemedScene } from '../../u37/ThemedScene';
import { installAssistantScene } from './assistantSeed';

type Props = {
  readonly variant: 'working' | 'empty';
  readonly theme: 'light' | 'dark';
};

const seedWorking = (): void => {
  installAssistantScene({ variant: 'working' });
  useAppStore.setState({
    voiceWorkingBy: { providerId: 'codex', model: 'gpt-5.6-luna', effort: 'low' },
  });
};

const seedEmpty = (): void => installAssistantScene({ variant: 'empty' });

export const VoiceAssistantScene = ({ variant, theme }: Props) => (
  <ThemedScene theme={theme}>
    <BoardShellScene afterSeed={variant === 'working' ? seedWorking : seedEmpty} />
  </ThemedScene>
);
