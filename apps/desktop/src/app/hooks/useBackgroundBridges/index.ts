import { startCompanionBridge } from '../../../features/companion/startCompanionBridge';
import { startSessionReadsLater } from '../../../features/session/background/startSessionReadsLater';
import { listenOrphansSwept } from '../../../features/monitoring/listenOrphansSwept';
import { listenWindowFacts } from '../../listenWindowFacts';
import { listenProjectMaterializeRequests } from '../../../features/session/projectMaterializeBridge';
import { listenToolNeeds } from '../../../features/connect/listenToolNeeds';
import { listenMountCommands } from '../../../features/session/mountQueryBridge';
import { startLiveRunWatch } from '../../../store/runtime/live-work/watchLiveRuns/startLiveRunWatch';
import { startWorktreeWriterBridge } from '../../../features/session/resolve/worktreeWriterBridge';
import { startPrWriteBridge } from '../../../features/review/prWriteBridge';
import { useAsyncSubscription } from '../useAsyncSubscription';

const startAutoRuntimeLazily = async (): Promise<() => void> =>
  (await import('../../../store/runtime/auto/startAutoRuntime')).startAutoRuntime();

export const useBackgroundBridges = (): void => {
  useAsyncSubscription({ start: startCompanionBridge });
  useAsyncSubscription({ start: startSessionReadsLater });
  useAsyncSubscription({ start: listenOrphansSwept });
  useAsyncSubscription({ start: listenWindowFacts });
  useAsyncSubscription({ start: listenProjectMaterializeRequests });
  useAsyncSubscription({ start: listenToolNeeds });
  useAsyncSubscription({ start: listenMountCommands });
  useAsyncSubscription({ start: startAutoRuntimeLazily });
  useAsyncSubscription({ start: startLiveRunWatch });
  useAsyncSubscription({ start: startWorktreeWriterBridge });
  useAsyncSubscription({ start: startPrWriteBridge });
};
