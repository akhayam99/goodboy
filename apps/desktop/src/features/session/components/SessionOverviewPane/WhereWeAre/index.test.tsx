// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { STANDING_SLOT } from '@goodboy/core/context';
import { brandId, type ContextSlot, type IsoDateTime } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { selectIsContextTabOpen } from '../../../../../store/slices/contextDrawer/selectIsContextTabOpen';
import { WhereWeAre } from '.';

const session = aSession({ goal: 'Stop retried webhooks posting a second credit' });
const GOAL =
  'A redelivered webhook credits the account exactly once, and support can see in notify-relay why a delivery waits.';
const SENTENCE = "The double credit is fixed. Support can't see yet why a delivery waits.";
const SUMMARY = '#### Learned\n- Retries fire\n\n#### State\n- Dedupe check is **live**\n- More';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [session] });
});

afterEach(cleanup);

const minutesAgo = (minutes: number): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.now() - minutes * 60_000).toISOString() });

const slot = (key: string, value: string): ContextSlot => ({ key, value, enabled: true });

const show = ({ slots }: { readonly slots: ReadonlyArray<ContextSlot> }) => {
  store.setState({ sessionSlots: { [session.id]: slots } });
  render(<WhereWeAre session={session} />);
};

const written = slot(STANDING_SLOT, JSON.stringify({ text: SENTENCE, at: minutesAgo(2) }));

describe('where a session stands', () => {
  it('opens with the sentence and its age, then the goal in one line', () => {
    show({ slots: [slot('goal', GOAL), slot('last_output_summary', SUMMARY), written] });

    screen.getByText(SENTENCE);
    expect(document.querySelector('time')?.textContent).toBe('2m ago');
    expect(screen.queryByText(/Dedupe check/)).toBeNull();
    expect(screen.getByRole('button', { name: `Goal ${GOAL}` }).getAttribute('aria-expanded')).toBe(
      'false',
    );
  });

  it('opens the goal in place, and closes it again', () => {
    show({ slots: [slot('goal', GOAL), written] });
    const goal = screen.getByRole('button', { name: `Goal ${GOAL}` });

    fireEvent.click(goal);
    expect(goal.getAttribute('aria-expanded')).toBe('true');
    expect(selectIsContextTabOpen({ state: store.getState(), sessionId: session.id })).toBe(false);
    fireEvent.click(goal);
    expect(goal.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows a goal close to the title, and hides only an exact copy of it', () => {
    show({ slots: [slot('goal', `${session.goal} in payments-api`), written] });
    screen.getByRole('button', { name: `Goal ${session.goal} in payments-api` });
    cleanup();

    show({ slots: [slot('goal', session.goal), written] });
    expect(screen.queryByRole('button', { name: /^Goal/ })).toBeNull();
  });

  it('keeps the goal whole while no summary says where we are', () => {
    show({ slots: [slot('goal', GOAL)] });

    screen.getByRole('button', { name: `Goal: ${GOAL}` });
    expect(document.querySelector('[data-overview-standing]')).toBeNull();
  });

  it('reads the first line of the State of a summary that has no sentence', () => {
    store.setState({ contextUpdatedAt: { [session.id]: minutesAgo(60) } });
    show({ slots: [slot('goal', GOAL), slot('last_output_summary', SUMMARY)] });

    screen.getByText('Dedupe check is live');
    expect(document.querySelector('time')?.textContent).toBe('1h ago');
  });

  it('offers a goal under the sentence when there is none', () => {
    show({ slots: [written] });

    screen.getByText(SENTENCE);
    screen.getByRole('button', { name: 'Add a goal' });
  });

  it('keeps the last sentence with its own age after an update failed', () => {
    store.setState({
      summarizerStatus: {
        [session.id]: {
          status: 'error',
          lastUpdate: minutesAgo(0),
          error: 'the app is busy',
          lastAttempt: null,
        },
      },
    });
    show({ slots: [slot('goal', GOAL), written] });

    screen.getByText(SENTENCE);
    expect(document.querySelector('time')?.textContent).toBe('2m ago');
  });

  it('ignores a stored value it cannot read', () => {
    show({ slots: [slot('goal', GOAL), slot(STANDING_SLOT, '{"text":1}')] });

    expect(document.querySelector('[data-overview-standing]')).toBeNull();
  });
});
