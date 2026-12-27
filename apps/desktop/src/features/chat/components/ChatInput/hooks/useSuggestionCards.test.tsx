// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Session, SessionId } from '@goodboy/types';
import type { SessionNudge } from '../../../../../store/slices/nudges/state';
import type { RightSizePending, RightSizeSuggestion } from './useRightSizeNudge';

vi.mock('../../NudgeCard', () => ({ NudgeCard: () => null }));
vi.mock('../../RightSizeCard', () => ({ RightSizeCard: () => null }));
vi.mock('../../../../../shared/hooks/usePendingAction', () => ({
  usePendingAction: () => ({ pendingKeys: new Set<string>(), run: async () => true }),
}));
vi.mock('../../../../suggestions', () => ({
  useSessionSuggestions: ({ session }: { session: Session }) =>
    session.workflowRuns.length === 0
      ? [
          {
            id: 'plan-ready:plan-1',
            kind: 'plan-ready',
            priority: 20,
            title: 'the plan',
            sessionId: session.id,
            payload: { planId: 'plan-1' },
          },
        ]
      : [],
}));

const { useSuggestionCards } = await import('./useSuggestionCards');

const SESSION_ID = 'session-1' as SessionId;

const session = (workflowRuns: ReadonlyArray<unknown>): Session =>
  ({ id: SESSION_ID, workflowRuns }) as unknown as Session;

const rightSizePending = {} as RightSizePending;
const rightSizeSuggestion = {
  direction: 'up',
  kind: 'cost',
  costMultiplier: 2,
  model: 'opus',
} as unknown as RightSizeSuggestion;

type Overrides = {
  readonly workflowRuns?: ReadonlyArray<unknown>;
  readonly sessionNudge?: SessionNudge | null;
  readonly rightSizePending?: RightSizePending | null;
  readonly rightSizeSuggestion?: RightSizeSuggestion | null;
};

const noop = () => {};
const asyncNoop = async () => undefined;

const keysFor = (overrides: Overrides): ReadonlyArray<string> =>
  renderHook(() =>
    useSuggestionCards({
      session: session(overrides.workflowRuns ?? []),
      sessionNudge: overrides.sessionNudge ?? null,
      rightSizePending: overrides.rightSizePending ?? null,
      rightSizeSuggestion: overrides.rightSizeSuggestion ?? null,
      effectiveModel: 'sonnet',
      onUseSuggested: noop,
      onKeepCurrent: noop,
      onChangeModel: noop,
      dismissSessionNudge: asyncNoop,
      acceptSessionNudgeHandoff: asyncNoop,
    }),
  ).result.current.map((suggestion) => suggestion.key);

const planReady = { kind: 'plan-ready' } as unknown as SessionNudge;

describe('useSuggestionCards', () => {
  it('returns nothing when no suggestion applies', () => {
    expect(keysFor({})).toEqual([]);
  });

  it('offers the plan-ready card only when no workflow is attached', () => {
    expect(keysFor({ sessionNudge: planReady })).toEqual(['plan-ready']);
    expect(keysFor({ sessionNudge: planReady, workflowRuns: [{}] })).toEqual([]);
  });

  it('offers the right-size card only when both the pending and the suggestion exist', () => {
    expect(keysFor({ rightSizePending, rightSizeSuggestion })).toEqual(['right-size']);
    expect(keysFor({ rightSizePending })).toEqual([]);
    expect(keysFor({ rightSizeSuggestion })).toEqual([]);
  });

  it('keeps plan-ready, then right-size order', () => {
    expect(
      keysFor({
        sessionNudge: planReady,
        rightSizePending,
        rightSizeSuggestion,
      }),
    ).toEqual(['plan-ready', 'right-size']);
  });
});
