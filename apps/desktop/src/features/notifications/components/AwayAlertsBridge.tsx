import { Suspense } from 'react';
import { useAttentionSync } from '../../../shared/hooks/useAttentionSync';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import { useAwayAlerts } from '../hooks/useAwayAlerts';

const CallChipBridge = lazyNamed({
  load: () => import('../../calendar/chip/CallChipBridge'),
  pick: ({ CallChipBridge }) => CallChipBridge,
});

export const AwayAlertsBridge = () => {
  useAttentionSync();
  useAwayAlerts();
  return (
    <Suspense fallback={null}>
      <CallChipBridge />
    </Suspense>
  );
};
