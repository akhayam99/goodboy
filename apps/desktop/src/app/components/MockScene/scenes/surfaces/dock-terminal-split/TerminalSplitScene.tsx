import { useCallback, useEffect } from 'react';
import { ActivityRunScene } from '../../ActivityRunScene';
import { ThemedScene } from '../../u37/ThemedScene';
import { liftToRightEdge } from './liftToRightEdge';
import { seedTerminalSplit } from './seedTerminalSplit';

type Props = {
  readonly state: 'split' | 'tear';
  readonly theme: 'dark' | 'light';
};

const LIFT_DELAY_MS = 600;

export const TerminalSplitScene = ({ state, theme }: Props) => {
  const seed = useCallback(() => seedTerminalSplit({ isSplit: state === 'split' }), [state]);
  useEffect(() => {
    if (state !== 'tear') {
      return;
    }
    const timer = setTimeout(liftToRightEdge, LIFT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <ThemedScene theme={theme}>
      <ActivityRunScene onSeeded={seed} isPageFollowed />
    </ThemedScene>
  );
};
