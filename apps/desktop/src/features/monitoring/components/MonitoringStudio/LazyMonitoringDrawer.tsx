import { Suspense } from 'react';
import { lazyNamed } from '../../../../shared/lib/lazyNamed';
import { MonitoringDrawerFallback } from './MonitoringDrawerFallback';

const Drawer = lazyNamed({
  load: () => import('./MonitoringDrawer'),
  pick: ({ MonitoringDrawer }) => MonitoringDrawer,
});

type Props = {
  readonly onClose: () => void;
};

export const LazyMonitoringDrawer = ({ onClose }: Props) => (
  <Suspense fallback={<MonitoringDrawerFallback onClose={onClose} />}>
    <Drawer onClose={onClose} />
  </Suspense>
);
