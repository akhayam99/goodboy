// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { TEAM_PLACE_SCENES } from './place';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

type DrawParams = {
  readonly id: keyof typeof TEAM_PLACE_SCENES;
};

const draw = ({ id }: DrawParams) => {
  const Scene = TEAM_PLACE_SCENES[id];
  return render(<Scene />, { wrapper: ToastProvider });
};

describe('the Team scenes', () => {
  it.each([
    ['team-connect', 'Connect your Slack'],
    ['team-channels-none', 'Pick the channels you want to read'],
    ['team-all-read', 'No open mentions or answers in recent threads.'],
    ['team-key', 'Slack asks you to connect again'],
    ['team-away', "Slack doesn't answer"],
    ['team-key-unread', "Your key couldn't be read on this Mac"],
    ['team-reading', 'Reading 12 of 50'],
    ['team-refused', 'Join this channel in Slack first.'],
    ['team-refused-right', "This key can't send messages"],
    ['team-refused-key', "Slack doesn't accept this key anymore"],
    ['team-refused-place', "Slack doesn't let you write here."],
    ['team-read-only', 'This key can only read Slack'],
    ['team-read-only-words', 'This key can only read Slack'],
    ['team-read-only-mend', 'Slack makes a private app for you'],
    ['team-read-only-draft', 'Drafted by an agent'],
    ['team-unsure', "Slack didn't answer. It may have been sent."],
    ['team-unsure-network', "Slack didn't answer this itself. It may have been sent."],
    ['team-thread-gone', 'Slack says this thread is gone'],
    ['team-thread-failed', "Slack didn't give this thread"],
    ['team-list-none', 'No recent threads here.'],
    ['team-moved-note', 'Slack threads moved to Team'],
    ['team-talks-many', 'Reading 60 of 312'],
    ['team-bell', 'Nora Vale named you'],
    ['team-way-offer', 'Claude can learn how you write from 43 of your public messages'],
    ['team-way-learning', 'Claude is reading your messages'],
    ['team-way-used', 'Draft by Claude, from this thread and how you write'],
    ['team-way-failed', 'No provider gave a usable answer. Try again.'],
    ['slack-way', 'Kept on this computer. It goes with each draft.'],
    ['slack-way-long', 'Kept on this computer. It goes with each draft.'],
    ['slack-way-learning', 'Claude is reading your messages'],
    ['slack-way-failed', 'No provider gave a usable answer. Try again.'],
    ['slack-way-new-failed', 'No provider gave a usable answer. Try again.'],
    ['slack-way-none', 'Claude can learn how you write from 43 of your public messages'],
    ['slack-way-few', 'Needs 15 messages of yours in the public channels you follow. Found 6.'],
    [
      'team-ask-draft',
      'Draft by Claude, from this thread, #bugs, LED-12, PAYMENTS-API-3F and payments-api',
    ],
    ['team-task', 'Draft by Claude, from this thread'],
    ['team-task-long', /^Draft by Claude, from the first and the last/],
    ['team-task-no-link', "Slack didn't give the link of this thread."],
    ['team-task-made', 'LED-12 is created'],
  ] as const)('draws %s', async (id, text) => {
    draw({ id });

    await screen.findByText(text, undefined, WAIT);
  });

  it('puts a row away in the home scene', async () => {
    draw({ id: 'team-home' });
    const forYou = within(await screen.findByRole('region', { name: 'For you' }, WAIT));
    expect(forYou.getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(forYou.getAllByRole('button', { name: 'Done' })[0] ?? document.body);

    await waitFor(() => expect(forYou.getAllByRole('listitem')).toHaveLength(1), WAIT);
  });

  it('draws every thread of the list scene beside the open one', async () => {
    draw({ id: 'team-list' });

    await screen.findByRole('article', { name: 'Thread in #payments-api' }, WAIT);
    const list = within(screen.getByRole('region', { name: '#payments-api' }));
    expect(list.getAllByRole('button', { name: /^Open / })).toHaveLength(182);
    expect(list.getAllByText('Named you')).toHaveLength(2);
  });

  it('draws one row alone in the list scene of one thread', async () => {
    draw({ id: 'team-list-one' });

    await screen.findByRole('article', { name: 'Thread in #payments-api' }, WAIT);
    const list = within(screen.getByRole('region', { name: '#payments-api' }));
    expect(list.getAllByRole('button', { name: /^Open / })).toHaveLength(1);
  });

  it('puts the link of the task in the reply of the share scene', async () => {
    draw({ id: 'team-task-share' });

    const reply = await screen.findByRole('textbox', { name: /^Reply in/ }, WAIT);
    await waitFor(
      () =>
        expect(reply).toHaveProperty('value', 'LED-12 https://linear.app/harborline/issue/LED-12'),
      WAIT,
    );
    screen.getByRole('button', { name: 'Open LED-12' });
  });

  it('opens the thread in the thread scene', async () => {
    draw({ id: 'team-thread' });

    await screen.findByRole('article', { name: 'Thread in #payments-api' }, WAIT);
    screen.getByText('northwind-invoices.pdf');
  });
});
