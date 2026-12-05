import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { PaneShell, ScrollFade } from '@goodboy/ui';
import { SceneRunsSurface } from '../SceneRunsSurface';
import { InboxList } from '../../../../../features/inbox/components/InboxStudio/InboxList';
import { ScriptsPanel } from '../../../../../features/scripts/components/ScriptsPanel';
import { useAppStore, type LensKind } from '../../../../../store';
import { sceneClock } from '../../sceneClock';
import { SESSION, SESSION_ID, seedArtifactScene } from '../artifactSeed';
import { ShellFrame, seedShellChrome } from '../shellChrome';

const clock = sceneClock({ anchor: '2026-09-14T16:40:00.000Z' });

const NOW = clock.iso({ at: '2026-09-14T16:40:00.000Z' });

const noop = () => undefined;

const seedEmptySession = (): void => {
  useAppStore.setState({
    sessionArtifacts: { [SESSION_ID]: [] },
    sessionPhaseRuns: { [SESSION_ID]: [] },
    sessionPlans: { [SESSION_ID]: [] },
    sessionEvents: { [SESSION_ID]: [] },
    sessionOpenQuestions: { [SESSION_ID]: [] },
    sessionAnsweredQuestions: { [SESSION_ID]: [] },
    agentTurnState: {},
  });
};

const seedNoMounts = (): void => {
  seedEmptySession();
  useAppStore.setState({
    sessionProjectMounts: { [SESSION_ID]: [] },
    sessionWorktrees: { [SESSION_ID]: [] },
    sessionWorktreeRecords: { [SESSION_ID]: [] },
  });
};

type StateSceneProps = {
  readonly frame?: 'shell' | 'plain';
  readonly lens?: LensKind | null;
  readonly seed?: () => void;
  readonly afterMount?: () => () => void;
  readonly children: ReactNode;
};

const StateScene = ({
  frame = 'shell',
  lens = null,
  seed = seedEmptySession,
  afterMount,
  children,
}: StateSceneProps) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedArtifactScene({ focusedArtifactId: null });
    seedShellChrome({
      session: SESSION,
      siblings: [],
      branches: { [SESSION_ID]: 'hl/fix-duplicate-credit' },
      telemetryAt: NOW,
      lens,
    });
    seed();
    setIsReady(true);
  }, [lens, seed]);

  useEffect(() => {
    if (!isReady || afterMount === undefined) {
      return;
    }
    return afterMount();
  }, [isReady, afterMount]);

  if (!isReady) {
    return null;
  }

  if (frame === 'plain') {
    return (
      <main className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
        <ScrollFade className="min-h-0 flex-1" fadeSize={24}>
          <div className="mx-auto w-full max-w-2xl px-6 py-6">{children}</div>
        </ScrollFade>
      </main>
    );
  }

  return <ShellFrame session={SESSION} main={children} />;
};

export const U21_STATES_SCENES: Readonly<Record<string, ComponentType>> = {
  'runs-list-empty': () => (
    <StateScene lens="workflows">
      <SceneRunsSurface session={SESSION} />
    </StateScene>
  ),
  'scripts-empty': () => (
    <StateScene seed={seedNoMounts}>
      <ScriptsPanel
        workspaceId={SESSION.workspaceId}
        sessionId={SESSION_ID}
        onClose={() => undefined}
      />
    </StateScene>
  ),
  'inbox-empty': () => (
    <StateScene lens="plans">
      <PaneShell title="Tasks">
        <InboxList
          totalCount={0}
          visibleCount={0}
          connectedCount={1}
          failureCount={0}
          isLoading={false}
          hasFiltersActive={false}
          onOpenSettings={noop}
          onClearFilters={noop}
        >
          {null}
        </InboxList>
      </PaneShell>
    </StateScene>
  ),
};
