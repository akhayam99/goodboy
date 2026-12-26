import { lazyNamed } from '../../../../shared/lib/lazyNamed';

export const LazyLinkWorkPanel = lazyNamed({
  load: () => import('./LinkWorkPanel'),
  pick: ({ LinkWorkPanel }) => LinkWorkPanel,
});
