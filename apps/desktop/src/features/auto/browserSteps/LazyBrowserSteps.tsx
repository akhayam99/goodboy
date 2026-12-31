import { Suspense } from 'react';
import type { ComponentProps } from 'react';
import { lazyNamed } from '../../../shared/lib/lazyNamed';

const Steps = lazyNamed({
  load: () => import('./BrowserSteps'),
  pick: ({ BrowserSteps }) => BrowserSteps,
});

type Props = ComponentProps<typeof Steps>;

export const LazyBrowserSteps = ({ browser }: Props) => (
  <Suspense fallback={null}>
    <Steps browser={browser} />
  </Suspense>
);
