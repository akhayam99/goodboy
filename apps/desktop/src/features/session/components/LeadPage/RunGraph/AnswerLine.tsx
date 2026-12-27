import type { AnswerPart } from '../../../work/answerPartsOf';

type Props = {
  readonly parts: ReadonlyArray<AnswerPart>;
};

export const AnswerLine = ({ parts }: Props) =>
  parts.map((part, index) =>
    part.kind === 'text' ? (
      <span key={`${index}:text`}>{part.text}</span>
    ) : (
      <code key={`${index}:code`} className="text-code">
        {part.text}
      </code>
    ),
  );
