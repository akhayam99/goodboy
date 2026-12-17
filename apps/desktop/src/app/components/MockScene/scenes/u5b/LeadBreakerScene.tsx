import { useEffect } from 'react';
import { applyDocumentTheme } from '../../../../../shared/lib/theme';
import { C07AutoFrame } from '../u25/c07/C07AutoFrame';
import type { C07Seed } from '../u25/c07/c07AutoSeed';

type Props = {
  readonly theme: 'dark' | 'light';
};

const BREAKER: C07Seed = { state: 'breaker', place: 'auto' };

export const LeadBreakerScene = ({ theme }: Props) => {
  useEffect(() => {
    applyDocumentTheme({ theme });
  }, [theme]);
  return <C07AutoFrame seed={BREAKER} />;
};
