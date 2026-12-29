import { useState } from 'react';

type Params = {
  readonly isLoading: boolean;
};

type Phase = 'waiting' | 'loading' | 'done';

export const useIsFirstLoad = ({ isLoading }: Params): boolean => {
  const [phase, setPhase] = useState<Phase>('waiting');
  if (phase === 'waiting' && isLoading) {
    setPhase('loading');
  }
  if (phase === 'loading' && !isLoading) {
    setPhase('done');
  }
  return phase === 'loading';
};
