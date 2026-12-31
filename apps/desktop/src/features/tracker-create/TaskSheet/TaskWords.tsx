import { DraftField } from '../../../shared/components/DraftField';
import { hasFieldFocus } from '../../../shared/utils/hasFieldFocus';
import type { TaskWordsState } from '../hooks/useTaskWords';
import { TASK_TITLE_MAX } from '../TASK_TITLE_MAX';
import type { TaskStop } from '../taskStopOf';
import { ReadFailed } from '../../../shared/components/ReadFailed';

type Props = {
  readonly words: TaskWordsState;
  readonly quoteName: string;
  readonly stop: TaskStop | null;
  readonly isCreating: boolean;
  readonly isWhole: boolean;
};

const WHOLE_ROWS = 400;

type DraftLineParams = Pick<TaskWordsState, 'isWriting' | 'readerLabel'> & {
  readonly quoteName: string;
};

const draftLineOf = ({ isWriting, readerLabel, quoteName }: DraftLineParams): string | null => {
  if (isWriting) {
    return readerLabel === null ? 'Writing…' : `${readerLabel} is writing…`;
  }
  return readerLabel === null ? null : `Draft by ${readerLabel}, from ${quoteName}`;
};

export const TaskWords = ({ words, quoteName, stop, isCreating, isWhole }: Props) => {
  const { isWriting, readerLabel } = words;
  const draftLine = draftLineOf({ isWriting, readerLabel, quoteName });
  const titleError =
    stop === 'long-title'
      ? `The title can have ${TASK_TITLE_MAX} characters. This one has ${[...words.title.trim()].length}.`
      : null;

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {words.error === null ? null : <ReadFailed text={words.error} onRetry={words.retry} />}
      {words.error !== null || draftLine === null ? null : (
        <span role="status" className="text-meta text-muted-foreground">
          {draftLine}
        </span>
      )}
      <DraftField
        label="Title"
        isLabelShown
        isAutoFocused={!hasFieldFocus({ besides: null })}
        minRows={1}
        maxRows={6}
        value={words.title}
        isDisabled={isCreating}
        error={titleError}
        onChange={words.setTitle}
      />
      <DraftField
        label="Text"
        isLabelShown
        minRows={4}
        maxRows={isWhole ? WHOLE_ROWS : 12}
        value={words.text}
        isDisabled={isCreating}
        onChange={words.setText}
      />
    </div>
  );
};
