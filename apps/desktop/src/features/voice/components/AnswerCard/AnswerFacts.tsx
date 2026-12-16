import type { AnswerFact } from '../../../commands/answer';

type Props = {
  readonly facts: ReadonlyArray<AnswerFact>;
};

export const AnswerFacts = ({ facts }: Props) => (
  <dl
    data-voice-answer-facts=""
    className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-default gap-y-tight"
  >
    {facts.map((fact) => (
      <div key={fact.label} className="contents">
        <dt className="text-meta text-muted-foreground">{fact.label}</dt>
        <dd className="min-w-0 truncate text-ui text-foreground">{fact.value}</dd>
      </div>
    ))}
  </dl>
);
