import type { ProviderId } from '@goodboy/types';
import type { SavedOrder } from './savedOrder';

type Params = {
  readonly ids: ReadonlyArray<ProviderId>;
};

export const soloOrderOf = ({ ids }: Params): SavedOrder => ({
  policy: ids.map((id) => ({ id, state: 'on' })),
  hiddenModels: {},
  refused: [],
});
