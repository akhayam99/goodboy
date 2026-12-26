import { useEffect, useMemo } from 'react';
import { dispatchWindowEvent } from '../../../../../../shared/lib/dispatchWindowEvent';
import { BoardShellScene } from '../../BoardShellScene';
import { seedSwitcher } from './seedSwitcher';
import type { SwitcherVariant } from './switcherSceneSeeds';

type Props = {
  readonly variant: SwitcherVariant;
};

const OPEN_DELAY_MS = 600;

export const SwitcherScene = ({ variant }: Props) => {
  const afterSeed = useMemo(() => () => seedSwitcher({ variant }), [variant]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      dispatchWindowEvent({ name: 'goodboy:open-workspace-switcher' });
    }, OPEN_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return <BoardShellScene afterSeed={afterSeed} />;
};
