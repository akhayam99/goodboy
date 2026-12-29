// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import {
  createFakeSlack,
  SLACK_CHANNEL,
  SLACK_ROOT_TS,
} from '../../../../store/slices/slack-drafts/testing/fakeSlack';
import {
  DRAFT_BODY,
  DRAFT_SESSION,
  DRAFT_WORKSPACE,
  seedSlackDraft,
} from '../../../../store/slices/slack-drafts/testing/seedSlackDraft';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const SIGNED = `${DRAFT_BODY}\n\n_Written by Goodboy_`;
const DOUBT = "Slack didn't answer. It may have been sent.";

let useAppStore: StoryStore;
let SlackThreadDetail: typeof import('./index').SlackThreadDetail;
let fake: ReturnType<typeof createFakeSlack>;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ SlackThreadDetail } = await import('./index'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fake = createFakeSlack();
  fake.plug();
  useAppStore.setState({ slackThreads: {}, slackUsers: {}, slackChannels: {} });
});

afterEach(cleanup);

const open = () =>
  render(
    <SlackThreadDetail
      workspaceId={DRAFT_WORKSPACE}
      channelId={SLACK_CHANNEL}
      threadTs={SLACK_ROOT_TS}
      fallbackChannelName="payments"
      fallbackMessage={null}
    />,
  );

const press = (name: string) => fireEvent.click(screen.getByText(name, { selector: 'button' }));
const draftGone = () =>
  waitFor(() => expect(screen.queryByRole('button', { name: 'Discard' })).toBeNull());

describe('the draft on the page of a thread', () => {
  it('is not there when nothing waits', async () => {
    await seedSlackDraft({ useAppStore, status: 'sent', decidedAt: 1 });
    open();

    await waitFor(() =>
      expect(screen.getAllByText(/Why did the refund job skip/).length).toBeGreaterThan(0),
    );
    expect(screen.queryByText('Drafted by an agent')).toBeNull();
  });

  it('sends once and goes away', async () => {
    await seedSlackDraft({ useAppStore });
    open();
    await screen.findByText('Drafted by an agent');

    press('Send');

    await waitFor(() => expect(screen.queryByText('Drafted by an agent')).toBeNull());
    await draftGone();
    expect(fake.slack.posts).toEqual([SIGNED]);
  });

  it('says why under the words when Slack refuses', async () => {
    await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'no';
    open();
    await screen.findByText('Drafted by an agent');

    press('Send');

    await screen.findByText('Join this channel in Slack first.');
    screen.getByText('Drafted by an agent');
    screen.getByText('Send', { selector: 'button' });
  });

  it('says it may have been sent, then sends again once on a press', async () => {
    await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'lost';
    open();
    await screen.findByText('Drafted by an agent');

    press('Send');
    await screen.findByText(DOUBT);
    screen.getByRole('button', { name: 'Open in Slack' });
    fake.slack.answer = 'yes';
    press('Send again');

    await draftGone();
    expect(fake.slack.posts).toHaveLength(2);
  });

  it('discards without posting', async () => {
    await seedSlackDraft({ useAppStore });
    open();
    await screen.findByText('Drafted by an agent');

    press('Discard');

    await draftGone();
    expect(fake.slack.posts).toEqual([]);
  });

  it('follows an answer given in the chat or in another window', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    open();
    await screen.findByText('Drafted by an agent');

    await act(async () => {
      await useAppStore
        .getState()
        .sendSessionSlackDraft({ draft: seeded.current(), body: DRAFT_BODY });
    });

    await draftGone();
    expect(useAppStore.getState().sessionSlackDrafts[DRAFT_SESSION]).toEqual([]);
  });
});
