import type { OpenQuestion } from '@goodboy/types';
import { DecisionLine } from '../../../../decisions/decisionSurfaces';
import { plainText } from '../../../../../shared/utils/plainText';
import { questionParts } from '../../../../context/questionParts';

type Props = {
  readonly question: OpenQuestion;
  readonly answer: string;
  readonly note: string | null;
  readonly onUndo: (() => void) | null;
};

export const AnsweredLine = ({ question, answer, note, onUndo }: Props) => (
  <DecisionLine
    id={`question:${question.id}`}
    kind="done"
    look="row"
    text={plainText({ text: questionParts({ text: question.text }).title })}
    answer={answer}
    note={note}
    {...(onUndo !== null && { onUndo })}
  />
);
