import type { AppStore } from '../../../../store/store';
import type { CaseWorld } from './caseWorldOf';
import type { evalFixture } from './evalWorld';

type Fixture = ReturnType<typeof evalFixture>;

type Params = {
  readonly fx: Fixture;
  readonly isFailedFix: boolean;
};

type Bag = { readonly [key: string]: unknown };

type BagParams = {
  readonly value: unknown;
};

const bagOf = ({ value }: BagParams): Bag | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : null;

export const reviewWorldOf = ({ fx, isFailedFix }: Params): CaseWorld => ({
  state: {},
  invoke: {},
  warm: async () => {
    const { useAppStore } = await import('../../../../store');
    const scene = await import('../../../../app/components/MockScene/scenes/resolveSeed');
    const before = useAppStore.getState();
    scene.seedResolveScene({
      expandedThreadId: scene.EXPANDED_THREAD_ID,
      ...(isFailedFix ? { failure: 'needs_run' as const } : {}),
    });
    const after = useAppStore.getState();
    const beforeBag = bagOf({ value: before }) ?? {};
    const moved: { [key: string]: unknown } = {};
    for (const [key, value] of Object.entries(after)) {
      const scoped = bagOf({ value });
      if (scoped !== null && scene.SESSION_ID in scoped) {
        moved[key] = {
          ...bagOf({ value: beforeBag[key] }),
          [fx.s2.id]: scoped[scene.SESSION_ID],
        };
      }
    }
    useAppStore.setState({
      ...Object.fromEntries(Object.entries(moved)),
      sessions: before.sessions,
      projects: before.projects,
      currentSessionId: before.currentSessionId,
      currentWorkspaceId: before.currentWorkspaceId,
      drawer: null,
    } satisfies Partial<AppStore> & Bag);
    if (isFailedFix) {
      const queue = useAppStore.getState().sessionResolveQueueItems[fx.s2.id] ?? [];
      useAppStore.setState({
        sessionResolveQueueItems: {
          ...useAppStore.getState().sessionResolveQueueItems,
          [fx.s2.id]: queue.filter(
            (entry) => entry.thread.threadId === scene.THREAD_IDS.idempotency,
          ),
        },
      });
    }
  },
});
