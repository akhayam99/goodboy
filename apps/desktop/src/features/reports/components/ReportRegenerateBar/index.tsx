import { useEffect, useState } from 'react';
import { Button, FieldError } from '@goodboy/ui';
import type { ReportArtifact, SessionId } from '@goodboy/types';
import { ReportHintPopover } from '../../../../shared/components/ReportHintPopover';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { ARTIFACT_REGENERATE_EVENT } from '../../ARTIFACT_REGENERATE_EVENT';
import { useReportRegenerate } from '../../useReportRegenerate';

type Props = {
  readonly sessionId: SessionId;
  readonly artifact: ReportArtifact;
};

type PressParams = {
  readonly key: string;
  readonly task: () => Promise<void>;
};

export const ReportRegenerateBar = ({ sessionId, artifact }: Props) => {
  const [isHintOpen, setIsHintOpen] = useState(false);
  const regenerate = useReportRegenerate({ sessionId, artifact });
  const { pendingKeys, run } = usePendingAction({ sessionId });

  useEffect(() => {
    const controller = new AbortController();
    window.addEventListener(
      ARTIFACT_REGENERATE_EVENT,
      (event) => {
        if (event instanceof CustomEvent && event.detail?.artifactId === artifact.id) {
          setIsHintOpen(true);
        }
      },
      { signal: controller.signal },
    );
    return () => controller.abort();
  }, [artifact.id]);
  const pressAction = ({ key, task }: PressParams) =>
    void run({ key, failureTitle: "Couldn't update the report", task });

  return (
    <div data-testid="report-regenerate" className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {regenerate.isRegenerating ? (
          <>
            <Button size="sm" variant="secondary" isBusy busyLabel="Regenerating" disabled>
              Regenerate
            </Button>
            <Button
              size="sm"
              variant="ghost"
              intent={actionIntentOf({ verb: 'Stop' })}
              disabled={pendingKeys.has('stop')}
              onClick={() => pressAction({ key: 'stop', task: regenerate.stop })}
            >
              Stop
            </Button>
          </>
        ) : (
          <>
            <ReportHintPopover
              title="Regenerate report"
              confirmLabel="Regenerate"
              isOpen={isHintOpen}
              onCancel={() => setIsHintOpen(false)}
              onConfirm={({ hint }) => {
                setIsHintOpen(false);
                void regenerate.regenerate({ hint });
              }}
              trigger={() => (
                <Button size="sm" variant="secondary" onClick={() => setIsHintOpen(true)}>
                  Regenerate
                </Button>
              )}
            />
            {regenerate.canUndo ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={pendingKeys.has('undo')}
                onClick={() => pressAction({ key: 'undo', task: regenerate.undo })}
              >
                Undo
              </Button>
            ) : null}
          </>
        )}
      </div>
      {regenerate.error === null ? null : (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <FieldError id="report-regenerate-problem" error={regenerate.error} />
          {regenerate.isRegenerating ? null : (
            <Button
              size="xs"
              variant="secondary"
              disabled={pendingKeys.has('retry')}
              onClick={() => pressAction({ key: 'retry', task: regenerate.retry })}
            >
              Retry report
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
