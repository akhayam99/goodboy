import type { OpenQuestion, SessionId } from '@goodboy/types';
import { OpenQuestionInlineCard } from './OpenQuestionInlineCard';
import { OpenQuestionLink } from './OpenQuestionLink';

type Props = {
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly sessionId: SessionId;
};

export const OpenQuestionCluster = ({ questions, sessionId }: Props) => (
  <div className="flex min-w-0 flex-col gap-2">
    {questions.map((question) =>
      question.status === 'open' ? (
        <OpenQuestionLink key={question.id} question={question} sessionId={sessionId} />
      ) : (
        <OpenQuestionInlineCard key={question.id} question={question} sessionId={sessionId} />
      ),
    )}
  </div>
);
