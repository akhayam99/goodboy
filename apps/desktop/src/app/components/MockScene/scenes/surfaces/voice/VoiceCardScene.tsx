import { useCallback, useState } from 'react';
import type { CardView } from '../../../../../../features/voice/cardViewOf';
import { useAppStore } from '../../../../../../store';
import { BoardShellScene } from '../../BoardShellScene';
import { ThemedScene } from '../../u37/ThemedScene';
import { talkToCard } from './talkToCard';
import { PlacedVoiceCard } from './PlacedVoiceCard';

type Props = {
  readonly view: CardView;
  readonly theme: 'light' | 'dark';
  readonly talk?: 'spoken' | 'refused';
};

export const VoiceCardScene = ({ view, theme, talk }: Props) => {
  const [isSeeded, setSeeded] = useState(false);
  const seedRoute = useCallback(() => {
    useAppStore.setState({
      voiceWorkingBy: { providerId: 'anthropic', model: 'claude-sonnet-5-6', effort: 'medium' },
    });
    if (talk !== undefined) {
      talkToCard({ isRefused: talk === 'refused' });
    }
    setSeeded(true);
  }, [talk]);
  return (
    <ThemedScene theme={theme}>
      <BoardShellScene afterSeed={seedRoute} />
      {isSeeded ? <PlacedVoiceCard view={view} /> : null}
    </ThemedScene>
  );
};
