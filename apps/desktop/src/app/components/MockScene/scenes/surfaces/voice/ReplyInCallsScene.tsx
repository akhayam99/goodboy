import { useCallback, useState } from 'react';
import type { ReplyNote } from '../../../../../../features/voice/reply/replyTypes';
import { BoardShellScene } from '../../BoardShellScene';
import { ThemedScene } from '../../u37/ThemedScene';
import { PlacedVoiceCard } from './PlacedVoiceCard';
import { seedReplyNote } from './seedReplyNote';
import { VOICE_CARD_VIEWS } from './voiceCardViews';

type Props = {
  readonly note: ReplyNote;
  readonly theme: 'light' | 'dark';
};

export const ReplyInCallsScene = ({ note, theme }: Props) => {
  const [isSeeded, setSeeded] = useState(false);
  const seed = useCallback(() => {
    seedReplyNote({ note });
    setSeeded(true);
  }, [note]);
  return (
    <ThemedScene theme={theme}>
      <BoardShellScene afterSeed={seed} />
      {isSeeded ? <PlacedVoiceCard view={VOICE_CARD_VIEWS.answer} /> : null}
    </ThemedScene>
  );
};
