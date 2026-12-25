export const DECISION_KEYS_AFTER_MS = 800;

export type DecisionKeyFacts = Readonly<{
  choiceCount: number;
  isKeyAllowed: boolean;
  canAnswer: boolean;
}>;

export type DecisionKeyAction =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'mark'; index: number; typed: string }>
  | Readonly<{ kind: 'answer' }>
  | Readonly<{ kind: 'clear' }>
  | Readonly<{ kind: 'write'; text: string }>;

type Params = {
  readonly key: string;
  readonly hasModifier: boolean;
  readonly isOnCard?: boolean;
  readonly isFieldEmpty: boolean;
  readonly typed: string;
  readonly inViewMs: number | null;
  readonly decision: DecisionKeyFacts | null;
};

const NONE: DecisionKeyAction = { kind: 'none' };

export const decisionKeyActionOf = ({
  key,
  hasModifier,
  isOnCard = false,
  isFieldEmpty,
  typed,
  inViewMs,
  decision,
}: Params): DecisionKeyAction => {
  if (decision === null || hasModifier) {
    return NONE;
  }
  const isDigit = /^[1-9]$/.test(key) && Number(key) <= decision.choiceCount;
  if (isOnCard && isDigit) {
    return { kind: 'mark', index: Number(key) - 1, typed: '' };
  }
  if (!isFieldEmpty) {
    return NONE;
  }
  const isReady = inViewMs !== null && inViewMs >= DECISION_KEYS_AFTER_MS;
  if (key === 'Enter') {
    return isReady && decision.isKeyAllowed && decision.canAnswer ? { kind: 'answer' } : NONE;
  }
  if (key === 'Backspace') {
    return typed === '' ? NONE : { kind: 'clear' };
  }
  if (isReady && isDigit) {
    return { kind: 'mark', index: Number(key) - 1, typed: `${typed}${key}` };
  }
  return key.length === 1 && typed !== '' ? { kind: 'write', text: `${typed}${key}` } : NONE;
};
