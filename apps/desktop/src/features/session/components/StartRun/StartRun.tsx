import { useEffect, useRef, type ReactNode } from 'react';
import type { MountId, SessionId, WorkspaceId } from '@goodboy/types';
import { PromptField } from '../../../../shared/components/PromptField';
import { useAutoTreeLimit } from '../../../auto/useAutoTreeLimit';
import type { RunAs } from '../../startRun/runAsOf';
import { RUN_ROUTE_COPY } from '../../startRun/runRouteCopy';
import { startRunMountOf } from '../../startRun/startRunMountOf';
import { startRunDetailOf } from '../../startRun/startRunDetailOf';
import { startRunEventName } from '../../startRun/startRunEventName';
import { startRunFileOf } from '../../startRun/startRunFileOf';
import { startRunWorkflowOf } from '../../startRun/startRunWorkflowOf';
import type { StartRunSources } from '../../startRun/startRunSources';
import { RunsStartForm } from '../StartForm/RunsStartForm';
import { StartPlusMenu } from '../StartForm/StartPlusMenu';
import { StartRunFileChip } from './StartRunFileChip';
import type { SessionDraftMount } from '../../../../store/slices/sessionDraft/startSessionFromDraft';
import { useStartRun } from './useStartRun';

type SlotParams = {
  readonly isStarting: boolean;
  readonly text: string;
  readonly setText: (text: string) => void;
};

type LeaveParams = {
  readonly text: string;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
  readonly mount?: SessionDraftMount | null;
  readonly label?: string;
  readonly fieldLabel?: string;
  readonly placeholder?: string;
  readonly demoAnchor?: string;
  readonly seedText?: string;
  readonly seedMountId?: MountId | null;
  readonly startRunAs?: RunAs;
  readonly sources?: StartRunSources | null;
  readonly header?: ReactNode;
  readonly note?: string | null;
  readonly blockedReason?: string | null;
  readonly minRows?: number;
  readonly isFromSources?: boolean;
  readonly isPlanHidden?: boolean;
  readonly between?: (params: SlotParams) => ReactNode;
  readonly actions?: (params: SlotParams) => ReactNode;
  readonly onStarted?: () => void;
  readonly onLaunched?: () => void;
  readonly onLeave?: (params: LeaveParams) => void;
};

export const StartRun = ({
  workspaceId,
  sessionId,
  mount = null,
  label = RUN_ROUTE_COPY.label,
  fieldLabel = label,
  placeholder = RUN_ROUTE_COPY.placeholder,
  demoAnchor,
  seedText,
  seedMountId,
  startRunAs,
  sources = null,
  header,
  note,
  blockedReason = null,
  minRows,
  isFromSources = false,
  isPlanHidden = false,
  between,
  actions,
  onStarted,
  onLaunched,
  onLeave,
}: Props) => {
  const limit = useAutoTreeLimit({ workspaceId, sessionId });
  const run = useStartRun({
    workspaceId,
    sessionId,
    mount,
    seedText,
    seedMountId,
    startRunAs,
    sources,
    onStarted,
    onLaunched,
    prepare: limit.start,
    settleLimit: limit.settle,
  });
  const sectionRef = useRef<HTMLElement | null>(null);
  const hasText = run.text.trim() !== '';
  const { setText, setFile, setMountId, takeWorkflow } = run;
  const textRef = useRef(run.text);
  textRef.current = run.text;
  const leaveRef = useRef(onLeave);
  leaveRef.current = onLeave;

  useEffect(() => () => leaveRef.current?.({ text: textRef.current }), []);

  useEffect(() => {
    if (isFromSources) {
      return;
    }
    const onOpen = (event: Event): void => {
      const text = startRunDetailOf({ event });
      if (text !== '') {
        setText(text);
      }
      const file = startRunFileOf({ event });
      if (file !== null) {
        setFile(file);
      }
      const pickedMountId = startRunMountOf({ event });
      if (pickedMountId !== null) {
        setMountId(pickedMountId);
      }
      const workflowId = startRunWorkflowOf({ event });
      if (workflowId !== null) {
        takeWorkflow({ workflowId });
      }
      window.requestAnimationFrame(() =>
        sectionRef.current?.querySelector<HTMLTextAreaElement>('textarea')?.focus(),
      );
    };
    const name = startRunEventName({ sessionId });
    window.addEventListener(name, onOpen);
    return () => window.removeEventListener(name, onOpen);
  }, [isFromSources, sessionId, setFile, setMountId, setText, takeWorkflow]);

  const slot: SlotParams = { isStarting: run.isStarting, text: run.text, setText: run.setText };

  return (
    <section ref={sectionRef} aria-label={label} className="flex min-w-0 flex-col gap-2">
      {run.file === null ? null : (
        <StartRunFileChip
          file={run.file}
          isDisabled={run.isStarting}
          onRemove={() => setFile(null)}
        />
      )}
      <RunsStartForm
        workspaceId={workspaceId}
        sessionId={sessionId}
        run={run}
        limit={limit}
        demoAnchor={demoAnchor}
        note={note}
        blockedReason={blockedReason}
        canDiscard={!isFromSources}
        isBranchLocked={isFromSources}
        isPlanHidden={isPlanHidden}
        actions={actions === undefined ? null : actions(slot)}
        field={({
          footerStart,
          footerSettings,
          model,
          actions: footerActions,
          suggestion,
          plus,
          onKeyDown,
        }) => (
          <>
            <PromptField
              kind="message"
              label={fieldLabel}
              value={run.text}
              onChange={run.setText}
              onSubmit={() => void run.start()}
              isSubmitBlocked={!hasText || run.isStarting || blockedReason !== null}
              placeholder={placeholder}
              disabled={run.isStarting}
              minRows={minRows ?? (hasText ? 2 : 1)}
              maxRows={isFromSources ? 10 : 8}
              keyLabels={{ send: 'start' }}
              files={run.files}
              notice={run.filesNotice}
              header={header}
              suggestion={suggestion}
              plus={
                plus === undefined ? undefined : (
                  <StartPlusMenu files={run.files} isDisabled={run.isStarting} entries={plus} />
                )
              }
              onKeyDown={onKeyDown}
              footerStart={
                <>
                  {footerStart}
                  {footerSettings}
                </>
              }
              model={model}
              actions={footerActions}
            />
            {between === undefined ? null : between(slot)}
          </>
        )}
      />
    </section>
  );
};
