import { useCallback } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { installFidoReads, type FidoReadsVariant } from './fidoReadsSeed';

type Props = {
  readonly variant: FidoReadsVariant;
};

export const FidoReadsScene = ({ variant }: Props) => {
  const seed = useCallback(() => installFidoReads({ variant }), [variant]);
  return <BoardShellScene afterSeed={seed} />;
};
