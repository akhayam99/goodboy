import { Suspense } from 'react';
import { lazyNamed } from '../../shared/lib/lazyNamed';

const Panel = lazyNamed({
  load: () => import('./HelpPanel'),
  pick: ({ HelpPanel }) => HelpPanel,
});

export const LazyHelpPanel = () => (
  <Suspense fallback={null}>
    <Panel />
  </Suspense>
);
