import { useAppStore } from '../../store';
import type { ImpactScope } from './lib';

type Params = {
  readonly scope?: ImpactScope;
  readonly door?: boolean;
};

export const openImpactStudio = ({ scope, door }: Params): void => {
  useAppStore.getState().navigate({
    studio: { kind: 'impact', scope: scope ?? null },
    ...(door === true && { mode: 'replace' }),
  });
};
