import { announce } from '../../shared/lib/announcer';
import { saidDecisions } from './saidDecisions';

type Params = {
  readonly scope: string;
  readonly id: string;
  readonly asker: string;
  readonly question: string;
  readonly choiceCount: number;
  readonly waitingCount: number;
};

export const sayDecision = ({
  scope,
  id,
  asker,
  question,
  choiceCount,
  waitingCount,
}: Params): void => {
  if (!saidDecisions.claim({ scope, id: `${id}:${question}` })) {
    return;
  }
  const parts = [
    `${asker}: ${question}`,
    choiceCount > 0 ? `${choiceCount} ${choiceCount === 1 ? 'choice' : 'choices'}.` : null,
    waitingCount > 1 ? `${waitingCount} decisions wait.` : null,
  ];
  announce({ message: parts.filter((part) => part !== null).join(' ') });
};
