export const DECISION_KEYS_AFTER_MS = 800;

export type DecisionKeyFacts = Readonly<{
  choiceCount: number;
  isKeyAllowed: boolean;
  canAnswer: boolean;
  hasMark: boolean;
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
  readonly isEscape: boolean;
  readonly isFieldEmpty: boolean;
  readonly typed: string;
  readonly inViewMs: number | null;
  readonly decision: DecisionKeyFacts | null;
};

const NONE: DecisionKeyAction = { kind: 'none' };

export const decisionKeyActionOf = ({
  key,
  hasModifier,
  isEscape,
  isFieldEmpty,
  typed,
  inViewMs,
  decision,
}: Params): DecisionKeyAction => {
  if (decision === null || hasModifier || !isFieldEmpty) {
    return NONE;
  }
  const isReady = inViewMs !== null && inViewMs >= DECISION_KEYS_AFTER_MS;
  if (key === 'Enter') {
    return isReady && decision.isKeyAllowed && decision.canAnswer ? { kind: 'answer' } : NONE;
  }
  if (isEscape || key === 'Backspace') {
    return typed !== '' || (isEscape && decision.hasMark) ? { kind: 'clear' } : NONE;
  }
  if (isReady && /^[1-9]$/.test(key) && Number(key) <= decision.choiceCount) {
    return { kind: 'mark', index: Number(key) - 1, typed: `${typed}${key}` };
  }
  return key.length === 1 && typed !== '' ? { kind: 'write', text: `${typed}${key}` } : NONE;
};
