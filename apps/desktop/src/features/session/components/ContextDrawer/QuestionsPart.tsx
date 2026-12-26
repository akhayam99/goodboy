import { useId, useState } from 'react';
import { Button } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useSessionOpenQuestions } from '../../../../store';
import { openLens } from '../../openLens';
import { ContextCutLine } from './ContextCutLine';
import { ContextExpander } from './ContextExpander';
import { isItemLeftOut } from './isItemLeftOut';
import { SummaryLine } from './SummaryLine';

const SHOWN = 5;

type Props = {
  readonly sessionId: SessionId;
  readonly questions: ReadonlyArray<string>;
  readonly leftOut: ReadonlyArray<string>;
};

export const QuestionsPart = ({ sessionId, questions, leftOut }: Props) => {
  const listId = useId();
  const [isAllShown, setIsAllShown] = useState(false);
  const open = useSessionOpenQuestions(sessionId).filter((question) => question.status === 'open');
  const cut = questions.filter((item) => isItemLeftOut({ item, leftOut })).length;
  return (
    <>
      <ul id={listId} aria-label="Open questions" className="flex min-w-0 flex-col gap-1">
        {(isAllShown ? questions : questions.slice(0, SHOWN)).map((question) => (
          <li key={question} className="flex min-w-0 items-start justify-between gap-default">
            <SummaryLine item={question} className="text-body text-foreground" />
            {open.some(({ text }) => text.trim() === question.trim()) ? (
              <Button
                variant="quiet"
                size="sm"
                isFlush
                aria-label={`Answer: ${question}`}
                onClick={() => openLens({ sessionId, lens: null })}
              >
                Answer
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {questions.length > SHOWN ? (
        <ContextExpander
          label={isAllShown ? 'Show fewer' : `${questions.length - SHOWN} more`}
          isOpen={isAllShown}
          controlsId={listId}
          onToggle={() => setIsAllShown(!isAllShown)}
        />
      ) : null}
      {cut === 0 ? null : <ContextCutLine count={cut} noun="question" />}
    </>
  );
};
