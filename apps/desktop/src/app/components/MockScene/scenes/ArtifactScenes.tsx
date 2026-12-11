import { useEffect, useState } from 'react';
import type { ArtifactId } from '@goodboy/types';
import { ArtifactStudio } from '../../../../features/artifacts/components/ArtifactStudio';
import { ShellFrame, seedShellChrome } from './shellChrome';
import { shellSiblingsOf } from './shellSiblings';
import {
  REPORT_ARTIFACT_ID,
  SESSION,
  SCOUTING_WIREFRAME_RUN_TITLE,
  SESSION_ID,
  WIREFRAME_HIGH_ARTIFACT_ID,
  WIREFRAME_LOW_ARTIFACT_ID,
  seedArtifactScene,
} from './artifactSeed';

type Props = {
  readonly artifactId: ArtifactId | null;
  readonly openRunTitle?: string;
};

const ArtifactScene = ({ artifactId, openRunTitle }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedArtifactScene({ focusedArtifactId: artifactId });
    seedShellChrome({
      session: SESSION,
      siblings: shellSiblingsOf({
        workspaceId: SESSION.workspaceId,
        projectId: SESSION.activeProjectId,
        idPrefix: 'mock-artifact',
        now: SESSION.updatedAt,
        exceptGoal: SESSION.goal,
      }),
      branches: {},
      telemetryAt: SESSION.updatedAt,
      lens: null,
    });
    setIsReady(true);
  }, [artifactId]);

  useEffect(() => {
    if (!isReady || openRunTitle === undefined) {
      return;
    }
    const interval = window.setInterval(() => {
      const row = [...window.document.querySelectorAll('button')].find(
        (button) => button.getAttribute('aria-label')?.includes(openRunTitle) === true,
      );
      if (row === undefined) {
        return;
      }
      row.click();
      window.clearInterval(interval);
    }, 120);
    return () => window.clearInterval(interval);
  }, [isReady, openRunTitle]);

  if (!isReady) {
    return null;
  }

  return <ShellFrame session={SESSION} main={<ArtifactStudio sessionId={SESSION_ID} />} />;
};

export const ArtifactReportScene = () => <ArtifactScene artifactId={REPORT_ARTIFACT_ID} />;

export const ArtifactWireframeLowScene = () => (
  <ArtifactScene artifactId={WIREFRAME_LOW_ARTIFACT_ID} />
);

export const ArtifactWireframeHighScene = () => (
  <ArtifactScene artifactId={WIREFRAME_HIGH_ARTIFACT_ID} />
);

export const ArtifactGeneratingScene = () => (
  <ArtifactScene artifactId={null} openRunTitle={SCOUTING_WIREFRAME_RUN_TITLE} />
);
