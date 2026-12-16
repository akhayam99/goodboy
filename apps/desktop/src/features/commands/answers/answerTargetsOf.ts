import type { Answer, AnswerTarget } from '../answer';
import type { TouchedId } from '../stepOutcome';

type Params = {
  readonly answer: Answer;
  readonly isPrimaryOnly?: boolean;
};

type TargetParams = {
  readonly target: AnswerTarget;
};

const touchedOf = ({ target }: TargetParams): TouchedId =>
  target.kind === 'place'
    ? { kind: 'place', id: target.place }
    : { kind: 'session', id: target.sessionId };

export const answerTargetsOf = ({
  answer,
  isPrimaryOnly = false,
}: Params): ReadonlyArray<TouchedId> => {
  const targets = [
    ...(answer.target === null ? [] : [answer.target]),
    ...(isPrimaryOnly ? [] : answer.items.map((item) => item.target)),
  ];
  const seen = new Set<string>();
  return targets
    .map((target) => touchedOf({ target }))
    .filter((touched) => {
      const key = `${touched.kind}:${touched.id}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
};
