import { brandId, type ArtifactId, type SessionId, type WorkflowRunId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { openArtifactPage } from '../../../artifacts/openArtifactPage';

type Props = {
  readonly sessionId: SessionId;
  readonly workflowRunId: WorkflowRunId;
};

export const RunSavedNote = ({ sessionId, workflowRunId }: Props) => {
  const artifactId = brandId<ArtifactId>({ value: `older-run-${workflowRunId}` });
  const hasNote = useAppStore(
    (state) =>
      state.sessionArtifacts[sessionId]?.some((artifact) => artifact.id === artifactId) === true,
  );
  if (!hasNote) {
    return null;
  }
  return (
    <div data-run-saved-note="" className="flex min-w-0 items-center">
      <Button
        size="sm"
        variant="secondary"
        onClick={() => openArtifactPage({ sessionId, artifactId })}
      >
        Open the note
      </Button>
    </div>
  );
};
