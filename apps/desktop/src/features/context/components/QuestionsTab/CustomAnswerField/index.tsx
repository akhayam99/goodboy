import type { KeyboardEvent } from 'react';
import { Pencil } from '@goodboy/ui/icons';
import type { LastWordsField } from '../../../../../shared/dictation/lastWords';
import { DICTATION_TARGETS } from '../../../../../shared/dictation/dictationTargets';
import { AgentComposer } from '../../../../../shared/components/AgentComposer';
import type { AgentFiles } from '../../../../../shared/hooks/useAgentFiles';
import type { OpenQuestionSelectMode } from '@goodboy/types';
import { AnswerOptionRow } from '../../../../../shared/components/AnswerOptionRow';
import { ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly files?: AgentFiles;
  readonly lastWords?: LastWordsField;
  readonly value: string;
  readonly open: boolean;
  readonly mode: OpenQuestionSelectMode;
  readonly disabled?: boolean;
  readonly dimmed?: boolean;
  readonly placeholder?: string;
  readonly keyNumber?: number;
  readonly onToggle: () => void;
  readonly onChange: (value: string) => void;
  readonly onSubmit: () => void;
  readonly onEscape: () => void;
};

export const CustomAnswerField = ({
  files,
  lastWords,
  value,
  open,
  mode,
  disabled = false,
  dimmed = false,
  placeholder = 'Tell the agent what you want instead',
  keyNumber,
  onToggle,
  onChange,
  onSubmit,
  onEscape,
}: Props) => {
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      onEscape();
    }
  };

  return (
    <AnswerOptionRow
      label="Something else"
      keyHint={keyNumber ?? <Pencil size={ICON_SIZE.row} aria-hidden />}
      selected={open}
      mode={mode}
      dimmed={dimmed}
      isFlat
      disabled={disabled}
      onToggle={onToggle}
    >
      {open && !disabled ? (
        <AgentComposer
          dictationTarget={DICTATION_TARGETS.agentAnswer}
          lastWords={lastWords}
          kind="message"
          isAutoFocused
          label="Your answer"
          text={value}
          attach="files"
          {...(files !== undefined && { files })}
          onTextChange={onChange}
          onSubmit={onSubmit}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          minRows={2}
          maxRows={6}
          className="relative z-10 w-full bg-background"
        />
      ) : (
        <span
          className={
            open && value.trim().length > 0 ? 'text-meta text-muted-foreground' : 'sr-only'
          }
        >
          {open && value.trim().length > 0 ? value : 'Write your own answer'}
        </span>
      )}
    </AnswerOptionRow>
  );
};
