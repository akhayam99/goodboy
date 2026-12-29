import { useEffect, useState } from 'react';
import type { ArtifactId } from '@goodboy/types';
import { ArtifactDocumentDrawer } from '../../../../../../features/artifacts/components/ArtifactDocumentDrawer';
import { ArtifactStudio } from '../../../../../../features/artifacts/components/ArtifactStudio';
import { ArtifactReadingDrawer } from '../../../../ArtifactReadingDrawer';
import { SESSION, SESSION_ID } from '../../artifactSeed';
import { ShellFrame } from '../../shellChrome';
import { seedDocument, type DocumentSubject } from './seedDocument';

type Props = {
  readonly subject: DocumentSubject;
  readonly place: 'panel' | 'page';
};

const keepOpen = (): void => undefined;

export const DocumentScene = ({ subject, place }: Props) => {
  const [artifactId, setArtifactId] = useState<ArtifactId | null>(null);

  useEffect(() => {
    setArtifactId(seedDocument({ subject }));
  }, [subject]);

  if (artifactId === null) {
    return null;
  }

  if (place === 'page') {
    return <ShellFrame session={SESSION} main={<ArtifactStudio sessionId={SESSION_ID} />} />;
  }

  return (
    <main className="panel-on-page h-screen min-w-0 bg-background text-foreground">
      {subject === 'plan' ? (
        <ArtifactDocumentDrawer
          sessionId={SESSION_ID}
          artifactId={artifactId}
          revision={null}
          onClose={keepOpen}
        />
      ) : (
        <ArtifactReadingDrawer sessionId={SESSION_ID} artifactId={artifactId} onClose={keepOpen} />
      )}
    </main>
  );
};
