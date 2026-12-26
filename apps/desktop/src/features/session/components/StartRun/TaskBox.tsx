import { Button, KeyHint } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { PromptField } from '../../../../shared/components/PromptField';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { selectSessionDraft } from '../../../../store/slices/sessionDraft/selectSessionDraft';
import { StartFailure } from '../StartForm/StartFailure';
import { useLimitedRun } from './useLimitedRun';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly explainText: string;
  readonly agentName: string;
  readonly isInPlace: boolean;
  readonly onStarted?: () => void;
};

type LineParams = {
  readonly agentName: string;
  readonly isReadOnly: boolean;
  readonly isInPlace: boolean;
};

const lineOf = ({ agentName, isReadOnly, isInPlace }: LineParams): string => {
  if (isReadOnly) {
    return `${agentName} only reads. It changes nothing.`;
  }
  return isInPlace
    ? `${agentName} works in the folder. Each turn is saved first.`
    : `${agentName} works in its own branch. Nothing is pushed.`;
};

export const TaskBox = ({ workspaceId, explainText, agentName, isInPlace, onStarted }: Props) => {
  const text = useAppStore((state) => selectSessionDraft({ state, workspaceId }).workflowGoal);
  const isReadOnly = text.trim() === explainText;
  const { run } = useLimitedRun({
    workspaceId,
    sessionId: null,
    mode: isReadOnly ? 'plan' : null,
    shouldKeepOtherText: true,
    onStarted,
  });
  const hasText = run.text.trim() !== '';
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <PromptField
        kind="message"
        label="Your task"
        value={run.text}
        onChange={run.setText}
        onSubmit={() => void run.start()}
        isSubmitBlocked={!hasText || run.isStarting}
        placeholder="Or write it in your own words"
        disabled={run.isStarting}
        minRows={2}
        maxRows={5}
        keyLabels={{ send: 'start' }}
        footerStart={
          <span className="text-meta text-faint-foreground">
            {lineOf({ agentName, isReadOnly, isInPlace })}
          </span>
        }
        actions={
          <Button
            size="sm"
            disabled={!hasText || run.isStarting}
            isBusy={run.isStarting}
            busyLabel="Starting"
            onClick={() => void run.start()}
            data-demo-anchor="setup-first-start"
            data-launch-primary=""
          >
            {run.error === null ? NAMES.start : NAMES.retry}
            <KeyHint keys={shortcutGlyphs('composer.send')} isOnTone />
          </Button>
        }
      />
      {run.error === null ? null : <StartFailure error={run.error} />}
    </div>
  );
};
