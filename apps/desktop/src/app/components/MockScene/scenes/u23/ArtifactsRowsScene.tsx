import { useEffect, useState } from 'react';
import { ArtifactStudio } from '../../../../../features/artifacts/components/ArtifactStudio';
import { applyDocumentTheme } from '../../../../../shared/lib/theme';
import { useAppStore } from '../../../../../store';
import { sceneClock } from '../../sceneClock';
import { SESSION, SESSION_ID, seedArtifactScene } from '../artifactSeed';
import { ShellFrame, seedShellChrome } from '../shellChrome';

const clock = sceneClock({ anchor: '2026-09-14T16:40:00.000Z' });

const NOW = clock.iso({ at: '2026-09-14T16:40:00.000Z' });

type Props = {
  readonly theme?: 'dark' | 'light';
  readonly isWireframeFree?: boolean;
};

export const ArtifactsRowsScene = ({ theme, isWireframeFree = false }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (theme !== undefined) {
      applyDocumentTheme({ theme });
    }
    seedArtifactScene({ focusedArtifactId: null, withStates: true });
    seedShellChrome({
      session: SESSION,
      siblings: [],
      branches: { [SESSION_ID]: 'hl/fix-duplicate-credit' },
      telemetryAt: NOW,
      lens: 'plans',
    });
    if (isWireframeFree) {
      useAppStore.setState((state) => ({
        sessionPhaseRuns: {
          ...state.sessionPhaseRuns,
          [SESSION_ID]: (state.sessionPhaseRuns[SESSION_ID] ?? []).filter(
            (agent) => agent.kind !== 'wireframe',
          ),
        },
        sessionArtifacts: {
          ...state.sessionArtifacts,
          [SESSION_ID]: (state.sessionArtifacts[SESSION_ID] ?? []).filter(
            (artifact) => artifact.kind !== 'wireframe',
          ),
        },
      }));
    }
    setIsReady(true);
  }, [theme, isWireframeFree]);

  if (!isReady) {
    return null;
  }

  return <ShellFrame session={SESSION} main={<ArtifactStudio sessionId={SESSION_ID} />} />;
};
