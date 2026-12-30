// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { TEAM_PLACE_SCENES } from './place';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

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
    ['team-moved-note', 'Slack threads moved to Team'],
    ['team-talks-many', 'Reading 60 of 312'],
    ['team-bell', 'Nora Vale named you'],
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

  it('puts the link of the task in the reply of the share scene', async () => {
    draw({ id: 'team-task-share' });

    const reply = await screen.findByRole('textbox', { name: /^Reply in/ }, WAIT);
    expect(reply).toHaveProperty('value', 'LED-12 https://linear.app/harborline/issue/LED-12');
    screen.getByRole('button', { name: 'Open LED-12' });
  });

  it('opens the thread in the thread scene', async () => {
    draw({ id: 'team-thread' });

    await screen.findByRole('article', { name: 'Thread in #payments-api' }, WAIT);
    screen.getByText('northwind-invoices.pdf');
  });
});
