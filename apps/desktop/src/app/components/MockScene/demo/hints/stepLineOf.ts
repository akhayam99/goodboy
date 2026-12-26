import type { DemoHint } from './demoHintTypes';

export const STUCK_LINE = 'This takes longer than it should. Press **Restart**.';

type Params = {
  readonly held: DemoHint | undefined;
  readonly acting: DemoHint | undefined;
  readonly active: DemoHint | undefined;
  readonly last: DemoHint | undefined;
  readonly working: string | undefined;
  readonly isRecovering: boolean;
  readonly isStuck: boolean;
};

export type StepLine =
  | Readonly<{ kind: 'press'; hintId: string; text: string }>
  | Readonly<{ kind: 'working'; text: string }>;

type HintParams = {
  readonly hint: DemoHint;
};

const lastWorkingOf = ({ hint }: HintParams): StepLine | null => {
  const text = hint.working?.at(-1)?.text;
  return text === undefined ? null : { kind: 'working', text };
};

const pressOf = ({ hint }: HintParams): StepLine => ({
  kind: 'press',
  hintId: hint.id,
  text: hint.instruction,
});

export const stepLineOf = ({
  held,
  acting,
  active,
  last,
  working,
  isRecovering,
  isStuck,
}: Params): StepLine | null => {
  const done = held ?? (active === undefined ? last : undefined);
  const doneLine = done === undefined ? null : lastWorkingOf({ hint: done });
  if (doneLine !== null) {
    return doneLine;
  }
  if (active === undefined) {
    return null;
  }
  if (isRecovering && active.recovery !== undefined) {
    return { kind: 'press', hintId: active.id, text: active.recovery.instruction };
  }
  if (acting !== undefined && isStuck) {
    return { kind: 'working', text: STUCK_LINE };
  }
  if (acting !== undefined && working !== undefined) {
    return { kind: 'working', text: working };
  }
  return pressOf({ hint: active });
};
