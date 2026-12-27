import type { LastWordsField } from '../../../../../shared/dictation/lastWords';
import { DICTATION_TARGETS } from '../../../../../shared/dictation/dictationTargets';
import { AgentComposer } from '../../../../../shared/components/AgentComposer';
import type { OpenQuestionId, OpenQuestionSelectMode } from '@goodboy/types';
import { useAnswerFiles } from '../../../hooks/useAnswerFiles';
import { AnswerOptionRow } from '../../../../../shared/components/AnswerOptionRow';
import type { AnswerInputMode } from '../AnswerSubmitButton/answerInputMode';
import { CustomAnswerField } from '../CustomAnswerField';

type Props = {
  readonly questionId: OpenQuestionId;
  readonly inputMode: AnswerInputMode;
  readonly suggestions: ReadonlyArray<string>;
  readonly recommended: string;
  readonly selectedSuggestions: ReadonlyArray<string>;
  readonly customAnswer: string;
  readonly showCustomField: boolean;
  readonly askerName: string | null;
  readonly isSettled: boolean;
  readonly isHandedOff: boolean;
  readonly isCompact: boolean;
  readonly lastWords: LastWordsField;
  readonly onToggleSuggestion: (suggestion: string) => void;
  readonly onToggleCustomField: () => void;
  readonly onSetCustomAnswer: (text: string) => void;
  readonly onSubmit: () => void;
  readonly onEscape: () => void;
};

const selectModeOf = (inputMode: AnswerInputMode): OpenQuestionSelectMode =>
  inputMode === 'many' ? 'many' : 'one';

export const QuestionAnswerInput = ({
  questionId,
  inputMode,
  suggestions,
  recommended,
  selectedSuggestions,
  customAnswer,
  showCustomField,
  askerName,
  isSettled,
  isHandedOff,
  isCompact,
  lastWords,
  onToggleSuggestion,
  onToggleCustomField,
  onSetCustomAnswer,
  onSubmit,
  onEscape,
}: Props) => {
  const files = useAnswerFiles({ questionId });
  const isInert = isSettled || isHandedOff;
  const placeholder = `Tell ${askerName ?? 'the agent'} what you want instead`;

  if (inputMode === 'text') {
    if (isSettled) {
      return (
        <p className="rounded-md bg-fill px-3 py-2 text-body text-foreground">{customAnswer}</p>
      );
    }
    return (
      <AgentComposer
        dictationTarget={DICTATION_TARGETS.agentAnswer}
        lastWords={lastWords}
        kind="message"
        label="Your answer"
        text={customAnswer}
        attach="files"
        files={files}
        isDisabled={isHandedOff}
        onTextChange={onSetCustomAnswer}
        onSubmit={onSubmit}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') {
            event.preventDefault();
            onEscape();
          }
        }}
        placeholder={`Type your answer for ${askerName ?? 'the agent'}`}
        minRows={isCompact ? 2 : 3}
        maxRows={8}
      />
    );
  }

  const mode = selectModeOf(inputMode);
  const isCustomOn = showCustomField;

  return (
    <div
      role={mode === 'many' ? 'group' : 'radiogroup'}
      aria-label={mode === 'many' ? 'Pick one or more answers' : 'Pick one answer'}
      className="flex flex-col"
    >
      {suggestions.map((suggestion, index) => {
        const isSelected = !isHandedOff && selectedSuggestions.includes(suggestion);
        return (
          <AnswerOptionRow
            key={suggestion}
            label={suggestion}
            keyHint={index + 1}
            mode={mode}
            selected={isSelected}
            recommended={recommended.length > 0 && suggestion === recommended}
            dimmed={isHandedOff || (isSettled && !isSelected)}
            disabled={isInert}
            onToggle={() => onToggleSuggestion(suggestion)}
          />
        );
      })}
      {(!isSettled || isCustomOn) && (
        <CustomAnswerField
          lastWords={lastWords}
          files={files}
          value={customAnswer}
          open={!isHandedOff && isCustomOn}
          mode={mode}
          disabled={isInert}
          dimmed={isHandedOff}
          placeholder={placeholder}
          keyNumber={suggestions.length + 1}
          onToggle={onToggleCustomField}
          onChange={onSetCustomAnswer}
          onSubmit={onSubmit}
          onEscape={onEscape}
        />
      )}
    </div>
  );
};
