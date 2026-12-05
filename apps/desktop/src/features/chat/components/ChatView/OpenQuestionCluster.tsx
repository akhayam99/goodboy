import type { OpenQuestion, SessionId } from '@goodboy/types';
import { OpenQuestionInlineCard } from './OpenQuestionInlineCard';
import { OpenQuestionRow } from './OpenQuestionRow';

type Props = {
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly sessionId: SessionId;
  readonly isDocked?: boolean;
};

export const OpenQuestionCluster = ({ questions, sessionId, isDocked = false }: Props) => (
  <div className="flex min-w-0 flex-col gap-2">
    {questions.map((question) =>
      question.status === 'open' ? (
        <OpenQuestionRow
          key={question.id}
          question={question}
          sessionId={sessionId}
          isDocked={isDocked}
        />
      ) : (
        <OpenQuestionInlineCard key={question.id} question={question} sessionId={sessionId} />
      ),
    )}
  </div>
);
