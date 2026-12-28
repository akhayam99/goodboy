import { useEffect, useMemo } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import type { RepoPullVariant } from './repoPullSeeds';
import { seedRepoPull } from './seedRepoPull';
import { settleRepoPull } from './settleRepoPull';

type Props = {
  readonly variant: RepoPullVariant;
};

const OPEN_DELAY_MS = 600;
const SETTLE_DELAY_MS = 900;
const BADGE = '[data-shell-rail-item="repo-pull"]';

export const RepoPullScene = ({ variant }: Props) => {
  const afterSeed = useMemo(() => () => seedRepoPull({ variant }), [variant]);

  useEffect(() => {
    if (variant === 'badge') {
      return undefined;
    }
    const opening = window.setTimeout(
      () => document.querySelector<HTMLButtonElement>(BADGE)?.click(),
      OPEN_DELAY_MS,
    );
    const settling =
      variant === 'done' ? window.setTimeout(settleRepoPull, SETTLE_DELAY_MS) : undefined;
    return () => {
      window.clearTimeout(opening);
      window.clearTimeout(settling);
    };
  }, [variant]);

  return <BoardShellScene afterSeed={afterSeed} />;
};
