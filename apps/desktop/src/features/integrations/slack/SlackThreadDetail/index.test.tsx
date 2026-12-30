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
import { teamFeedOf } from '../../../../store/slices/team/teamFeedOf';
import { ME, reachOf } from '../../../team/rows/testing/teamFixtures';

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

const knowReadOnly = () => {
  const { rights, ...reach } = reachOf();
  const feed = teamFeedOf({
    workspaceId: DRAFT_WORKSPACE,
    person: { source: 'slack', teamId: 'T1', userId: ME },
    reach: { ...reach, rights: { ...rights, canReply: false, canReact: false } },
    channels: [],
    threadFailures: [],
    kept: { marks: [], channelReads: [], agentWrites: [] },
    now: 0,
    previous: null,
  });
  useAppStore.setState({ teamFeeds: { [DRAFT_WORKSPACE]: feed } });
};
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

describe('a reply written on the page of a thread', () => {
  const failedNow = () => screen.findByText("Didn't post");
  const say = async (text: string) => {
    await waitFor(() =>
      expect(screen.getAllByText(/Why did the refund job skip/).length).toBeGreaterThan(0),
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  };

  it('is not posted twice by Retry when its answer got lost', async () => {
    fake.slack.answer = 'lost-after-it-landed';
    open();
    await say('On it.');
    await failedNow();
    screen.getByText(DOUBT);

    fake.slack.answer = 'yes';
    press('Retry');

    await waitFor(() => expect(screen.queryByText("Didn't post")).toBeNull());
    expect(fake.slack.posts).toEqual(['On it.']);
    await screen.findByText('On it.');
  });

  it('is posted again by Retry only when Slack says it is not there', async () => {
    fake.slack.answer = 'lost';
    open();
    await say('On it.');
    await failedNow();

    fake.slack.canLook = false;
    press('Retry');
    await waitFor(() => expect(fake.slack.looks).toBe(1));
    await failedNow();
    expect(fake.slack.posts).toHaveLength(1);

    fake.slack.canLook = true;
    fake.slack.answer = 'yes';
    press('Retry');
    await waitFor(() => expect(screen.queryByText("Didn't post")).toBeNull());
    expect(fake.slack.posts).toHaveLength(2);
  });

  it('says the reason once when the key is what stops it', async () => {
    fake.slack.answer = 'no';
    fake.slack.refusal = { kind: 'scope', message: 'missing_scope: chat:write' };
    open();
    await say('On it.');
    await failedNow();

    expect(screen.getAllByText("This key can't send messages")).toHaveLength(1);
    screen.getByText('Connect Slack again, then press Retry.');
    screen.getByRole('button', { name: 'Let it reply' });
  });
});

describe('the page of a thread with a key that can only read', () => {
  it('says so and draws nothing that cannot work, also beside a draft', async () => {
    await seedSlackDraft({ useAppStore });
    knowReadOnly();
    open();
    await screen.findByText('Drafted by an agent');

    expect(screen.getAllByText('This key can only read Slack')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Let it reply' })).toHaveLength(1);
    expect(screen.queryByText("This key can't send messages")).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a reaction' })).toBeNull();
  });
});
