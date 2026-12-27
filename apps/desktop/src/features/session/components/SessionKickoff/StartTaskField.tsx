import { useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { DICTATION_TARGETS } from '../../../../shared/dictation/dictationTargets';
import type { LastWordsField } from '../../../../shared/dictation/lastWords';
import { withTalkHint } from '../../../../shared/dictation/withTalkHint';
import { useAppStore } from '../../../../store';
import { selectSessionDraft } from '../../../../store/slices/sessionDraft/selectSessionDraft';
import { PromptField, type PromptFieldFiles } from '../../../../shared/components/PromptField';
import type { PromptFieldFold } from '../../../../shared/components/PromptField/PromptFieldBody';
import { START_KIND_COPY } from '../../startKind/startKindCopy';
import type { StartFieldSlots } from '../StartForm/StartForm';
import { StartPlusMenu } from '../StartForm/StartPlusMenu';
import { DraftTasks } from './DraftTasks';
import { TaskPicker } from './TaskPicker';

type Fold = PromptFieldFold & {
  readonly placeholder: string;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly isDisabled: boolean;
  readonly isSubmitBlocked: boolean;
  readonly files: PromptFieldFiles;
  readonly filesNotice: string | null;
  readonly slots: StartFieldSlots;
  readonly lastWords: LastWordsField;
  readonly onSubmit: () => void;
  readonly fold?: Fold;
};

export const StartTaskField = ({
  workspaceId,
  isDisabled,
  isSubmitBlocked,
  files,
  filesNotice,
  slots,
  lastWords,
  onSubmit,
  fold,
}: Props) => {
  const goal = useAppStore((state) => selectSessionDraft({ state, workspaceId }).workflowGoal);
  const hasTask = useAppStore(
    (state) => selectSessionDraft({ state, workspaceId }).pickedIssues.length > 0,
  );
  const [isWriting, setIsWriting] = useState(false);
  const patchSessionDraft = useAppStore((state) => state.patchSessionDraft);
  const openPlaceholder = isWriting
    ? withTalkHint({ text: START_KIND_COPY.goalSpoken })
    : START_KIND_COPY.goalPlaceholder;

  return (
    <section
      aria-label={START_KIND_COPY.goal}
      onFocus={(event) => setIsWriting(event.target instanceof HTMLTextAreaElement)}
      onBlur={() => setIsWriting(false)}
      className="flex flex-col gap-tight"
    >
      <DraftTasks workspaceId={workspaceId} />
      <PromptField
        kind="message"
        label={START_KIND_COPY.goal}
        value={goal}
        onChange={(next) => patchSessionDraft({ workspaceId, patch: { workflowGoal: next } })}
        onSubmit={onSubmit}
        isSubmitBlocked={isSubmitBlocked}
        placeholder={fold?.isFolded === true ? fold.placeholder : openPlaceholder}
        dictationTarget={DICTATION_TARGETS.startTask}
        lastWords={lastWords}
        disabled={isDisabled}
        files={files}
        notice={filesNotice}
        minRows={2}
        {...(fold !== undefined && { fold })}
        maxRows={8}
        keyLabels={{ send: 'start' }}
        isKickoffField
        suggestion={slots.suggestion}
        plus={
          slots.plus === undefined ? undefined : (
            <StartPlusMenu files={files} isDisabled={isDisabled} entries={slots.plus} />
          )
        }
        onKeyDown={slots.onKeyDown}
        footerStart={
          <>
            {hasTask ? null : <TaskPicker workspaceId={workspaceId} isDisabled={isDisabled} />}
            {slots.footerStart}
          </>
        }
        footerSecond={slots.footerSettings}
        model={slots.model}
        actions={slots.actions}
      />
    </section>
  );
};
