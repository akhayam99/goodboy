// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { brandId, type IsoDateTime } from '@goodboy/types';
import { THINKING_PHRASE } from '../../utils/livePhraseOf';
import { conversationStopOf } from './conversationStopOf';
import type { ConversationLive, ConversationStop } from '../../../../shared/types/conversationStop';
import { DockLiveLine } from './DockLiveLine';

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

const renderLine = ({
  live = LIVE,
  stop = stopOf(),
  isStopArmed = false,
}: {
  readonly live?: ConversationLive;
  readonly stop?: ConversationStop;
  readonly isStopArmed?: boolean;
}) => render(<DockLiveLine live={live} stop={stop} isStopArmed={isStopArmed} />);

describe('DockLiveLine', () => {
  it('says what runs and names what Stop stops', () => {
    const stop = stopOf({ label: 'Stop Auto and 2 agents', sentence: 'Implementer running' });
    renderLine({ stop });

    screen.getByText('Implementer running');
    fireEvent.click(screen.getByRole('button', { name: 'Stop Auto and 2 agents' }));
    expect(stop.stop).toHaveBeenCalledOnce();
  });

  it('offers Show in chat beside Stop when the stop carries it', () => {
    const run = vi.fn();
    const stop = stopOf({
      sentence: '2 agents working, 1 of 10 done',
      show: { label: 'Show in chat', run },
    });
    renderLine({ stop });

    screen.getByText('2 agents working, 1 of 10 done');
    fireEvent.click(screen.getByRole('button', { name: 'Show in chat' }));
    expect(run).toHaveBeenCalledOnce();
  });

  it('puts See notes and Open plan in the same strip, before Show in chat', () => {
    const seeNotes = vi.fn();
    const stop = stopOf({
      sentence: 'Tester is working, 1 of 3 done',
      show: { label: 'Show in chat', run: vi.fn() },
      extras: [
        { label: 'Open plan', run: vi.fn() },
        { label: 'See notes', run: seeNotes },
      ],
    });
    renderLine({ stop });

    const labels = screen.getAllByRole('button').map((button) => button.textContent);
    expect(labels.indexOf('See notes')).toBeLessThan(labels.indexOf('Show in chat'));
    expect(labels.indexOf('Open plan')).toBeLessThan(labels.indexOf('Show in chat'));
    fireEvent.click(screen.getByRole('button', { name: 'See notes' }));
    expect(seeNotes).toHaveBeenCalledOnce();
  });

  it('shows every action once, with Stop run outside their group', () => {
    const stop = stopOf({
      sentence: 'Tester is working',
      show: { label: 'Show in chat', run: vi.fn() },
      extras: [
        { label: 'Open plan', run: vi.fn() },
        { label: 'See notes', run: vi.fn() },
      ],
    });
    const { container } = renderLine({ stop });

    const actions = container.querySelector('[data-dock-actions]');
    const stopButton = screen.getByRole('button', { name: stop.label });
    expect(actions?.querySelectorAll('button')).toHaveLength(3);
    expect(actions?.contains(stopButton)).toBe(false);
  });

  it('keeps only the actions when the chat owns the status', () => {
    const stop = stopOf({ sentence: '', show: { label: 'Show in chat', run: vi.fn() } });
    const startedAt = brandId<IsoDateTime>({ value: '2026-10-13T12:00:00.000Z' });
    const { container } = renderLine({ live: { ...LIVE, startedAt }, stop });

    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(container.querySelector('[data-dock-live]')?.textContent).not.toMatch(/\d+[hms]/);
    screen.getByRole('button', { name: 'Show in chat' });
    screen.getByRole('button', { name: 'Stop' });
  });

  it('draws nothing when the chat owns the status and the head holds Stop', () => {
    const { container } = renderLine({ stop: stopOf({ sentence: '', isButtonInHead: true }) });

    expect(container.firstChild).toBeNull();
  });

  it('keeps the strip while Esc is armed, so the hint shows', () => {
    renderLine({ stop: stopOf({ sentence: '', isButtonInHead: true }), isStopArmed: true });

    screen.getByText('Esc again to stop');
  });

  it('reads the waiting phrase over a thinking phrase', () => {
    renderLine({ live: { ...LIVE, phrase: THINKING_PHRASE, waitingFor: 'Tester' } });

    screen.getByText('Waiting for Tester');
  });

  it('turns busy on Stopping, and keeps its label off the row', () => {
    renderLine({ stop: stopOf({ phase: 'stopping' }) });

    screen.getByText('Stopping', { selector: '[role="status"]' });
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    const line = document.querySelector<HTMLElement>('[data-dock-live]');
    expect(line?.getAttribute('data-stop-phase')).toBe('stopping');
  });

  it('offers Force stop once the exit takes too long, and it asks again', () => {
    const stop = stopOf({ phase: 'stalled' });
    renderLine({ stop });

    screen.getByText('Still stopping');
    fireEvent.click(screen.getByRole('button', { name: 'Force stop' }));
    expect(stop.stop).toHaveBeenCalledOnce();
  });

  it('shows Esc again to stop only while the first Esc is armed', () => {
    const { container } = renderLine({});
    expect(within(container).queryByText('Esc again to stop')).toBeNull();
    cleanup();

    renderLine({ isStopArmed: true });
    screen.getByText('Esc again to stop');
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
