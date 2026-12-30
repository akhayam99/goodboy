import { useCallback, useState } from 'react';
import type { CardView } from '../../../../../../features/voice/cardViewOf';
import { useAppStore } from '../../../../../../store';
import { BoardShellScene } from '../../BoardShellScene';
import { installFidoReads } from './fidoReadsSeed';
import { PlacedVoiceCard } from './PlacedVoiceCard';

const VIEW = {
  kind: 'consent',
  id: 'scene-fido-reads',
  sentence: 'I need your yes to read your meetings.',
  item: { kind: 'consent', read: 'meetings', providers: [] },
} as const satisfies CardView;

export const FidoReadsCardScene = () => {
  const [isSeeded, setIsSeeded] = useState(false);
  const seed = useCallback(() => {
    installFidoReads({ variant: 'off-long' });
    useAppStore.getState().closeDrawer();
    setIsSeeded(true);
  }, []);
  return (
    <>
      <BoardShellScene afterSeed={seed} />
      {isSeeded ? <PlacedVoiceCard view={VIEW} /> : null}
    </>
  );
};
