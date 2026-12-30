import { useAppStore } from '../../../../store';
import { WordHintCard } from './WordHintCard';

export const WordHint = () => {
  const hint = useAppStore((state) => state.voiceWordHint);
  const field = hint?.field.deref();
  if (hint === null || field === undefined || !field.isConnected) {
    return null;
  }
  return <WordHintCard key={hint.word} word={hint.word} field={field} />;
};
