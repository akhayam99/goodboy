import { useRef, useState } from 'react';
import { Button, useEscapeLayer } from '@goodboy/ui';
import type { OpenQuestionId } from '@goodboy/types';
import { AgentComposer } from '../../../../../shared/components/AgentComposer';
import { withTalkHint } from '../../../../../shared/dictation/withTalkHint';
import type { LastWordsField } from '../../../../../shared/dictation/lastWords';
import { DICTATION_TARGETS } from '../../../../../shared/dictation/dictationTargets';
import { useAnswerFiles } from '../../../hooks/useAnswerFiles';

type Props = {
  readonly questionId: OpenQuestionId;
  readonly text: string;
  readonly isOnly: boolean;
  readonly isDisabled: boolean;
  readonly isSendShown: boolean;
  readonly lastWords: LastWordsField;
  readonly onChange: (text: string) => void;
  readonly onSend: () => void;
  readonly onLeave: () => void;
};

const LINES = 7;

export const OwnAnswer = ({
  questionId,
  text,
  isOnly,
  isDisabled,
  isSendShown,
  lastWords,
  onChange,
  onSend,
  onLeave,
}: Props) => {
  const files = useAnswerFiles({ questionId });
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const [isWriting, setIsWriting] = useState(false);
  useEscapeLayer(onLeave, isWriting);
  return (
    <div
      onFocus={(event) => setIsWriting(event.target instanceof HTMLTextAreaElement)}
      onBlur={() => setIsWriting(false)}
      className="min-w-0"
    >
      <AgentComposer
        isInline
        fieldRef={fieldRef}
        dictationTarget={DICTATION_TARGETS.agentAnswer}
        lastWords={lastWords}
        label="Your own answer"
        placeholder={
          isWriting
            ? withTalkHint({ text: 'Write your own answer' })
            : isOnly
              ? 'Write your answer'
              : 'Or write your own answer'
        }
        text={text}
        attach="files"
        files={files}
        isDisabled={isDisabled}
        onTextChange={onChange}
        onSubmit={onSend}
        minRows={1}
        maxRows={LINES}
        className="border-transparent bg-fill"
        textClassName="text-body [unicode-bidi:plaintext]"
        actions={
          isSendShown && text.trim() !== '' ? (
            <Button size="sm" disabled={isDisabled} onClick={onSend}>
              Send
            </Button>
          ) : null
        }
      />
    </div>
  );
};
