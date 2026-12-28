import { Suspense, useState } from 'react';
import { DrawerFrame } from '@goodboy/ui';
import type { ArtifactId, SessionId } from '@goodboy/types';
import { sessionPlace, useAppStore } from '../../../store';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import { readingArtifactOf } from './readingArtifact';
import { ArtifactSkeleton } from './ArtifactSkeleton';

const ReportStudio = lazyNamed({
  load: () => import('../../../features/reports/components/ReportStudio'),
  pick: ({ ReportStudio }) => ReportStudio,
});

const WireframeViewer = lazyNamed({
  load: () => import('../../../features/wireframes/components/WireframeViewer'),
  pick: ({ WireframeViewer }) => WireframeViewer,
});

type Props = {
  readonly sessionId: SessionId;
  readonly artifactId: ArtifactId;
  readonly onClose: () => void;
};

export const ArtifactReadingDrawer = ({ sessionId, artifactId, onClose }: Props) => {
  const artifact = useAppStore((s) => readingArtifactOf({ state: s, sessionId, artifactId }));
  const navigate = useAppStore((s) => s.navigate);
  const [headSlot, setHeadSlot] = useState<HTMLElement | null>(null);

  if (artifact === null) {
    return null;
  }

  return (
    <DrawerFrame
      title={artifact.title}
      icon={CONCEPT_ICONS.artifacts}
      iconClassName="text-muted-foreground"
      count={artifact.kind === 'report' ? undefined : `v${artifact.revision}`}
      action={
        artifact.kind === 'report' ? <span ref={setHeadSlot} className="flex min-w-0" /> : undefined
      }
      onClose={onClose}
      page={{
        tooltip: 'Open in Artifacts',
        onOpen: () =>
          navigate({
            to: sessionPlace({
              sessionId,
              lens: 'plans',
              target: { kind: 'artifact', artifactId: artifact.id },
            }),
          }),
      }}
    >
      <div
        data-testid="artifact-reading-drawer"
        data-artifact-kind={artifact.kind}
        className="@container flex min-w-0 flex-col gap-default"
      >
        <Suspense fallback={<ArtifactSkeleton />}>
          {artifact.kind === 'report' ? (
            <ReportStudio sessionId={sessionId} artifact={artifact} headSlot={headSlot} />
          ) : (
            <WireframeViewer sessionId={sessionId} artifact={artifact} />
          )}
        </Suspense>
      </div>
    </DrawerFrame>
  );
};
