import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import type { SavedOrder } from './savedOrder';

type Params = {
  readonly ids: ReadonlyArray<ProviderId>;
};

export const soloOrderOf = ({ ids }: Params): SavedOrder => ({
  policy: [
    ...ids.map((id) => ({ id, state: 'on' as const })),
    ...PROVIDER_IDS.filter((id) => !ids.includes(id)).map((id) => ({ id, state: 'off' as const })),
  ],
  hiddenModels: {},
  refused: [],
});
