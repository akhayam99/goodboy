import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  readonly headSlot: HTMLElement | null;
};

type PressParams = {
  readonly key: string;
  readonly task: () => Promise<void>;
};

export const ReportRegenerateBar = ({ sessionId, artifact, headSlot }: Props) => {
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

  const controls = (
    <span data-testid="report-regenerate" className="flex min-w-0 items-center gap-2">
      {regenerate.isRegenerating ? (
        <>
          <Button size="sm" variant="secondary" isBusy busyLabel="Writing again" disabled>
            Write again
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
            title="Write this report again"
            confirmLabel="Write again"
            isOpen={isHintOpen}
            onCancel={() => setIsHintOpen(false)}
            onConfirm={({ hint }) => {
              setIsHintOpen(false);
              void regenerate.regenerate({ hint });
            }}
            trigger={() => (
              <Button size="sm" variant="secondary" onClick={() => setIsHintOpen(true)}>
                Write again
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
    </span>
  );

  return (
    <>
      {headSlot === null ? null : createPortal(controls, headSlot)}
      {regenerate.error === null ? null : (
        <div
          data-testid="report-regenerate-problem"
          className="flex min-w-0 flex-wrap items-center gap-2"
        >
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
    </>
  );
};
