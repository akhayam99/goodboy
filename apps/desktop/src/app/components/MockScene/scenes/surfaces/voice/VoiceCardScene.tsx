import type { CardView } from '../../../../../../features/voice/cardViewOf';
import { VoiceCard } from '../../../../../../features/voice/components/VoiceCard';
import { useAppStore } from '../../../../../../store';
import { BoardShellScene } from '../../BoardShellScene';
import { ThemedScene } from '../../u37/ThemedScene';

type Props = {
  readonly view: CardView;
  readonly theme: 'light' | 'dark';
};

const noop = (): void => undefined;

const seedRoute = (): void =>
  useAppStore.setState({
    voiceWorkingBy: { providerId: 'anthropic', model: 'claude-sonnet-5-6', effort: 'medium' },
  });

export const VoiceCardScene = ({ view, theme }: Props) => (
  <ThemedScene theme={theme}>
    <BoardShellScene afterSeed={seedRoute} />
    <div className="fixed right-4 bottom-4">
      <VoiceCard view={view} onClose={noop} onOpen={noop} />
    </div>
  </ThemedScene>
);
