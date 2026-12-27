// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { THINKING_PHRASE } from '../../utils/livePhraseOf';
import { conversationStopOf } from './conversationStopOf';
import type { ConversationLive, ConversationStop } from '../../../../shared/types/conversationStop';
import { DecisionListContext } from '../../../decisions/decisionListContext';
import { ConversationLiveRow } from './ConversationLiveRow';

afterEach(cleanup);

const LIVE: ConversationLive = {
  phrase: 'Running pnpm install',
  startedAt: null,
  waitingFor: null,
  stepAgentId: null,
};

const stopOf = (overrides: Partial<ConversationStop> = {}): ConversationStop => ({
  label: 'Stop',
  phase: 'idle',
  sentence: null,
  stop: vi.fn(),
  ...overrides,
});

type RowParams = {
  readonly live?: ConversationLive;
  readonly stop?: ConversationStop;
};

type AskParams = {
  readonly count: number;
  readonly sentence: string;
};

const renderRow = ({ live = LIVE, stop = stopOf() }: RowParams) =>
  render(<ConversationLiveRow live={live} stop={stop} />);

describe('ConversationLiveRow', () => {
  it('says what runs at the end of the chat, and holds no button', () => {
    renderRow({ stop: stopOf({ sentence: 'Implementer running' }) });

    screen.getByText('Implementer running');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('draws nothing when the chat already owns the status', () => {
    const { container } = renderRow({ stop: stopOf({ sentence: '' }) });

    expect(container.childElementCount).toBe(0);
  });

  it('keeps its place empty under an open ask, so the card above does not move', () => {
    const rowUnder = ({ count, sentence }: AskParams) => (
      <DecisionListContext.Provider value={{ openId: null, count, choose: vi.fn() }}>
        <ConversationLiveRow live={LIVE} stop={stopOf({ sentence })} />
      </DecisionListContext.Provider>
    );
    const { container, rerender } = render(rowUnder({ count: 0, sentence: 'Thinking' }));
    rerender(rowUnder({ count: 1, sentence: 'Thinking' }));
    rerender(rowUnder({ count: 1, sentence: '' }));
    rerender(rowUnder({ count: 1, sentence: '' }));

    expect(container.childElementCount).toBe(1);
    expect(container.textContent).toBe('');

    rerender(rowUnder({ count: 0, sentence: '' }));
    expect(container.childElementCount).toBe(0);
  });

  it('reads the waiting phrase over a thinking phrase', () => {
    renderRow({ live: { ...LIVE, phrase: THINKING_PHRASE, waitingFor: 'Tester' } });

    screen.getByText('Waiting for Tester');
  });

  it('says Stopping, then Still stopping once the exit takes too long', () => {
    renderRow({ stop: stopOf({ phase: 'stopping' }) });
    screen.getByText('Stopping');
    cleanup();
    renderRow({ stop: stopOf({ phase: 'stalled' }) });
    screen.getByText('Still stopping');
  });
});

describe('conversationStopOf', () => {
  const agentStop = { phase: 'idle' as const, isLive: true, isBlocked: false, stop: vi.fn() };
  const nothingOpen = { hasOpenAsk: false, isStoppedAnswer: false };

  it('prefers the scope the conversation names', () => {
    const scoped = stopOf({ label: 'Stop Auto' });

    expect(
      conversationStopOf({
        ...nothingOpen,
        agentStop,
        scoped,
        isRunning: true,
      }),
    ).toBe(scoped);
  });

  it('offers no Stop when nothing runs', () => {
    expect(
      conversationStopOf({
        ...nothingOpen,
        agentStop: { ...agentStop, isLive: false },
        scoped: null,
        isRunning: false,
      }),
    ).toBeNull();
  });

  it('keeps Stop beside a permission ask, saying what the agent waits for', () => {
    const stop = conversationStopOf({
      ...nothingOpen,
      agentStop: { ...agentStop, isBlocked: true },
      scoped: null,
      isRunning: false,
      hasOpenAsk: true,
    });

    expect(stop?.label).toBe('Stop');
    expect(stop?.sentence).toBe('Asking you');
    expect(stop?.stop).toBe(agentStop.stop);
  });

  it('does not read as asking when nothing is open', () => {
    const stop = conversationStopOf({
      ...nothingOpen,
      agentStop: { ...agentStop, isBlocked: true },
      scoped: null,
      isRunning: false,
    });

    expect(stop?.sentence).toBeNull();
  });

  it('offers no Stop on an answer that never went out', () => {
    expect(
      conversationStopOf({
        ...nothingOpen,
        agentStop: { ...agentStop, isBlocked: true },
        scoped: null,
        isRunning: false,
        isStoppedAnswer: true,
      }),
    ).toBeNull();
  });

  it('keeps Stop during the start of a turn, before the run is live', () => {
    const stop = conversationStopOf({
      ...nothingOpen,
      agentStop: { ...agentStop, isLive: false },
      scoped: null,
      isRunning: true,
    });

    expect(stop?.label).toBe('Stop');
  });
});
