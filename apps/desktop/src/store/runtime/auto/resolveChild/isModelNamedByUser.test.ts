import { describe, expect, it } from 'vitest';
import type { DelegateChildSpec } from '@goodboy/core/auto';
import { isModelNamedByUser } from './isModelNamedByUser';

type ChildParams = {
  readonly model: string;
};

const childOf = ({ model }: ChildParams): DelegateChildSpec => ({
  role: 'reviewer',
  title: null,
  task: 'review the ledger export in ledger-core',
  reason: 'a second pair of eyes',
  roleReason: null,
  provider: null,
  model,
  effort: null,
  modelReason: null,
  taskType: null,
  difficulty: null,
  doneWhen: null,
  expected: null,
  artifactIds: [],
  mount: null,
  revises: null,
  changeFrom: [],
  publish: null,
  facts: [],
  decisions: [],
  forQuestion: null,
  retryOf: null,
  replaces: null,
  shouldConfirm: false,
  isMergeAsked: false,
  isUserAsked: false,
  step: null,
});

describe('a model written the way the Lead menu prints it', () => {
  it.each(['anthropic/sonnet-5.5', 'sonnet-5.5', 'Sonnet 5.5', 'claude sonnet 5.5'])(
    'counts %s as named when the user wrote Sonnet 5.5',
    (model) => {
      expect(
        isModelNamedByUser({
          child: childOf({ model }),
          userText: 'run the ledger-core review on Sonnet 5.5',
        }),
      ).toBe(true);
    },
  );

  it('does not count a model the user never wrote', () => {
    expect(
      isModelNamedByUser({
        child: childOf({ model: 'anthropic/opus-5.5' }),
        userText: 'run the ledger-core review on Sonnet 5.5',
      }),
    ).toBe(false);
  });
});
