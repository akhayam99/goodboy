import type { AgentId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { DockStateLine } from '../../../../shared/components/DockStateLine';
import { NAMES } from '../../../../shared/utils/names';
import { formatErrorForHumans } from '../../formatErrorForHumans';
import { useLimitContinueWords } from '../../hooks/useLimitContinueWords';
import { useRunProvider } from '../../hooks/useRunProvider';
import { ChooseFolderAction } from '../ChooseFolderAction';
import { LimitContinueAction } from '../TranscriptCards/LimitContinueAction';
import type { DockFailure } from './dockFailureOf';

const STOPPED = 'The run stopped with an error.';

type Props = {
  readonly failure: DockFailure;
  readonly agentId: AgentId | null;
};

export const DockFailureLine = ({ failure, agentId }: Props) => {
  const providerId = useRunProvider({ agentId, runId: failure.runId });
  const continueWords = useLimitContinueWords({ runId: failure.runId });
  return failure.handoff === undefined ? (
    <DockStateLine
      state="failed"
      tone="danger"
      sentence={
        continueWords ??
        formatErrorForHumans({ message: failure.message, providerId }).body ??
        STOPPED
      }
    >
      {failure.runId === null ? null : <LimitContinueAction runId={failure.runId} />}
      <ChooseFolderAction message={failure.message} size="sm" variant="secondary" />
      {failure.retry === null ? null : (
        <Button
          variant="primary"
          size="sm"
          isBusy={failure.isRetrying}
          busyLabel="Retrying"
          onClick={failure.retry}
        >
          {NAMES.retry}
        </Button>
      )}
    </DockStateLine>
  ) : (
    <DockStateLine state="handoff" tone="neutral" sentence={failure.message}>
      {failure.handoff.open === null || failure.handoff.openLabel === null ? null : (
        <Button variant="primary" size="sm" onClick={failure.handoff.open}>
          {failure.handoff.openLabel}
        </Button>
      )}
    </DockStateLine>
  );
};
