import { useState } from 'react';
import { Button, FieldError, OverflowMenu, formatError } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { SESSION_BRIEF_LINE } from '../copy/sessionBriefLine';
import { REPORT_COPY } from './reportCopy';
import type { ReportAction } from './reportTypes';

type Props = {
  readonly meetingId: MeetingId;
  readonly action: ReportAction;
};

type Step = 'idle' | 'review' | 'todo' | 'session';

type RunParams = {
  readonly kind: 'todo' | 'session';
};

export const ReportActionRow = ({ meetingId, action }: Props) => {
  const [step, setStep] = useState<Step>('idle');
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const addMeetingActionTodo = useAppStore((state) => state.addMeetingActionTodo);
  const startMeetingActionSession = useAppStore((state) => state.startMeetingActionSession);

  const run = async ({ kind }: RunParams): Promise<void> => {
    const workspaceId = useAppStore.getState().currentWorkspaceId;
    if (workspaceId === null) {
      setProblem(REPORT_COPY.noWorkspaceLine);
      return;
    }
    setProblem(null);
    setIsBusy(true);
    try {
      const result =
        kind === 'todo'
          ? await addMeetingActionTodo({
              workspaceId,
              meetingId,
              text: action.text,
              now: Date.now(),
            })
          : await startMeetingActionSession({ workspaceId, meetingId, line: action.text });
      if (result.isOk) {
        setStep(kind);
        return;
      }
      setProblem(formatError(result.error));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <li data-report-action="" className="flex min-w-0 flex-col gap-tight">
      <span className="whitespace-pre-wrap text-body text-foreground">{action.text}</span>
      {action.owner === null ? null : (
        <span className="text-meta text-faint-foreground">{action.owner}</span>
      )}
      {step === 'idle' ? (
        <div className="flex items-center gap-tight">
          <OverflowMenu
            label="Action options"
            disabled={isBusy}
            entries={[
              {
                kind: 'item',
                key: 'todo',
                label: REPORT_COPY.addTodoLabel,
                onSelect: () => run({ kind: 'todo' }),
              },
              {
                kind: 'item',
                key: 'session',
                label: REPORT_COPY.startSessionLabel,
                onSelect: () => setStep('review'),
              },
            ]}
          />
        </div>
      ) : null}
      {step === 'review' ? (
        <div className="flex min-w-0 flex-col gap-tight">
          <blockquote className="whitespace-pre-wrap text-body text-foreground">
            {action.text}
          </blockquote>
          <p className="text-meta text-muted-foreground">{SESSION_BRIEF_LINE}</p>
          <div className="flex items-center gap-tight">
            <Button
              size="xs"
              isBusy={isBusy}
              busyLabel="Creating session"
              onClick={() => void run({ kind: 'session' })}
            >
              {REPORT_COPY.createSessionLabel}
            </Button>
            <Button size="xs" variant="quiet" onClick={() => setStep('idle')}>
              {REPORT_COPY.cancelLabel}
            </Button>
          </div>
        </div>
      ) : null}
      {step === 'todo' ? (
        <span className="text-meta text-faint-foreground">{REPORT_COPY.todoAddedLine}</span>
      ) : null}
      {step === 'session' ? (
        <span className="text-meta text-faint-foreground">{REPORT_COPY.sessionAddedLine}</span>
      ) : null}
      <FieldError id={`report-action-${action.text.length}`} error={problem} />
    </li>
  );
};
