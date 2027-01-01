// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createDecisionDesk } from '../../decisions/decisionDesk';
import { DecisionScope } from '../../decisions/decisionSurfaces';
import { AutoLivePlace } from './AutoLivePlace';
import type { AutoLiveRowFacts } from './autoLiveRowOf';

const WRITING: AutoLiveRowFacts = { state: 'working', phrase: 'Writing the answer' };
const LIVE_PLACE = 'auto-live-tree-ledger-core';
const desk = createDecisionDesk();

type ChatParams = {
  readonly turn: string;
  readonly facts: AutoLiveRowFacts | null;
  readonly count?: number;
  readonly place?: string;
};

const chatOf = ({ turn, facts, count = 1, place = LIVE_PLACE }: ChatParams) => (
  <DecisionScope desk={desk} list={{ openId: null, count, choose: vi.fn() }}>
    <ul key={turn} data-testid="turn">
      <AutoLivePlace place={place} facts={facts} />
    </ul>
  </DecisionScope>
);

afterEach(cleanup);

describe('AutoLivePlace under an open ask', () => {
  it('keeps its place when the row moves to a new turn just as the Lead ends', () => {
    const { getByTestId, rerender } = render(chatOf({ turn: 'answered', facts: WRITING }));

    rerender(chatOf({ turn: 'planned', facts: null }));

    expect(getByTestId('turn').childElementCount).toBe(1);
    expect(getByTestId('turn').textContent).toBe('');

    rerender(chatOf({ turn: 'later', facts: null }));
    expect(getByTestId('turn').childElementCount).toBe(1);
  });

  it('gives the place back once nothing asks', () => {
    const { getByTestId, rerender } = render(chatOf({ turn: 'answered', facts: WRITING }));
    rerender(chatOf({ turn: 'planned', facts: null }));

    rerender(chatOf({ turn: 'planned', facts: null, count: 0 }));
    expect(getByTestId('turn').childElementCount).toBe(0);

    rerender(chatOf({ turn: 'planned', facts: null }));
    expect(getByTestId('turn').childElementCount).toBe(0);
  });

  it('reserves nothing in a chat where no row was shown', () => {
    const { getByTestId, rerender } = render(chatOf({ turn: 'answered', facts: WRITING }));

    rerender(chatOf({ turn: 'other', facts: null, place: 'auto-live-tree-notify-relay' }));

    expect(getByTestId('turn').childElementCount).toBe(0);
  });
});
