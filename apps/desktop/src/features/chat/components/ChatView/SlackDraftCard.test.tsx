// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimIntegrationDraft } from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { teamFeedOf } from '../../../../store/slices/team/teamFeedOf';
import type { TeamRights } from '../../../team/rows/teamSnapshot';
import { ME, reachOf } from '../../../team/rows/testing/teamFixtures';
import {
  createFakeSlack,
  SLACK_CHANNEL,
  SLACK_ROOT_TS,
} from '../../../../store/slices/slack-drafts/testing/fakeSlack';
import {
  DRAFT_BODY,
  DRAFT_ID,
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
let TranscriptRows: typeof import('./TranscriptRows').TranscriptRows;
let fake: ReturnType<typeof createFakeSlack>;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ TranscriptRows } = await import('./TranscriptRows'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fake = createFakeSlack();
  stubStoryInvoke({
    ...fake.handlers,
    slack_list_channels: [{ id: SLACK_CHANNEL, name: 'payments' }],
    slack_list_users: [{ id: 'U-Robin', name: 'Robin Vale' }],
  });
  useAppStore.setState({ slackThreads: {}, slackUsers: {}, slackChannels: {} });
});

afterEach(cleanup);

const Transcript = () => {
  const drafts = useAppStore((state) => state.sessionSlackDrafts[DRAFT_SESSION]);
  return (
    <ul>
      <TranscriptRows
        rows={[]}
        oqByTurnOrdinal={new Map()}
        slackDrafts={drafts ?? []}
        sessionId={DRAFT_SESSION}
        selectedAgentId={'a1' as AgentId}
        workingDir={null}
        onRefreshAuth={() => undefined}
        onOpenDiff={() => undefined}
        isThinking={false}
        thinkingPhrase="Thinking"
        onRetryRun={() => undefined}
        retryingRunId={null}
      />
    </ul>
  );
};

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const isFilled = (name: string): boolean =>
  screen.getByRole('button', { name }).getAttribute('data-variant') === 'primary';
const knowRights = (rights: Pick<TeamRights, 'canReply' | 'canReact'>) => {
  const reach = reachOf({ rights: { ...reachOf().rights, ...rights } });
  const feed = teamFeedOf({
    workspaceId: DRAFT_WORKSPACE,
    person: { source: 'slack', teamId: 'T1', userId: ME },
    reach,
    channels: [],
    threadFailures: [],
    kept: { marks: [], channelReads: [], agentWrites: [] },
    now: 0,
    previous: null,
  });
  useAppStore.setState({ teamFeeds: { [DRAFT_WORKSPACE]: feed } });
};
const cardGone = () => waitFor(() => expect(screen.queryByTestId('slack-draft-card')).toBeNull());

describe('the card of a reply', () => {
  it('shows the quoted thread, the words, and Send, Edit, Discard', async () => {
    await seedSlackDraft({ useAppStore });
    render(<Transcript />);

    await screen.findByText('Reply ready for #payments');
    await screen.findByText('Robin Vale: Why did the refund job skip last night?');
    screen.getByText('Needs you');
    screen.getByText(DRAFT_BODY);
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Send',
      'Edit',
      'Discard',
    ]);
  });

  it('sends once when Send is pressed twice, and goes away', async () => {
    await seedSlackDraft({ useAppStore });
    render(<Transcript />);

    press('Send');
    fireEvent.click(screen.getAllByRole('button')[0]!);

    await cardGone();
    expect(fake.slack.posts).toEqual([SIGNED]);
  });

  it('sends the words the person edited', async () => {
    await seedSlackDraft({ useAppStore });
    render(<Transcript />);

    press('Edit');
    fireEvent.change(screen.getByLabelText('Edit reply'), {
      target: { value: 'Fixed, redeployed at 01:00.' },
    });
    press('Send');

    await cardGone();
    expect(fake.slack.posts).toEqual(['Fixed, redeployed at 01:00.\n\n_Written by Goodboy_']);
  });

  it('discards without posting', async () => {
    await seedSlackDraft({ useAppStore });
    render(<Transcript />);

    press('Discard');

    await cardGone();
    expect(fake.slack.posts).toEqual([]);
  });

  it('keeps the edited words and says why when Slack refuses', async () => {
    await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'no';
    render(<Transcript />);

    press('Edit');
    fireEvent.change(screen.getByLabelText('Edit reply'), { target: { value: 'Edited.' } });
    press('Send');

    await screen.findByText('Join this channel in Slack first.');
    expect(screen.getByLabelText('Edit reply')).toHaveProperty('value', 'Edited.');
    screen.getByRole('button', { name: 'Send' });
  });

  it('names the right that Slack misses', async () => {
    await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'no';
    fake.slack.refusal = { kind: 'scope', message: 'missing_scope: chat:write' };
    render(<Transcript />);

    press('Send');

    await screen.findByText("This key can't send messages");
    screen.getByText('Nothing was sent just now.');
    fireEvent.click(screen.getByRole('button', { name: 'Let it reply' }));
    screen.getByRole('region', { name: 'Connect Slack' });
  });

  it('says that the key cannot send before a press, and Send is not the main thing', async () => {
    await seedSlackDraft({ useAppStore });
    knowRights({ canReply: false, canReact: true });
    render(<Transcript />);

    await screen.findByText("This key can't send messages");
    expect(screen.queryByText('Nothing was sent just now.')).toBeNull();
    expect(isFilled('Send')).toBe(false);
    press('Let it reply');
    screen.getByRole('region', { name: 'Connect Slack' });
    press('Close Slack');

    screen.getByText("This key can't send messages");
    expect(isFilled('Send')).toBe(false);
    act(() => knowRights({ canReply: null, canReact: null }));
    expect(screen.queryByText("This key can't send messages")).toBeNull();
    expect(isFilled('Send')).toBe(true);
  });

  it('keeps the reason when the steps are closed halfway', async () => {
    await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'no';
    fake.slack.refusal = { kind: 'scope', message: 'missing_scope: chat:write' };
    render(<Transcript />);
    press('Send');
    await screen.findByText("This key can't send messages");

    press('Let it reply');
    press('Close Slack');

    screen.getByText("This key can't send messages");
    expect(isFilled('Send')).toBe(false);
  });

  it('says that the channel comes first, with the way there', async () => {
    await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'no';
    render(<Transcript />);

    press('Send');

    await screen.findByText('Join this channel in Slack first.');
    screen.getByRole('button', { name: 'Open in Slack' });
  });

  it.each([
    {
      message: 'missing_scope: channels:history',
      title: "This key can't read this conversation",
      way: 'Connect again',
    },
    { message: 'missing_scope', title: "This key can't send messages", way: 'Let it reply' },
  ])('says "$title" when the thread cannot be read', async ({ message, title, way }) => {
    await seedSlackDraft({ useAppStore });
    fake.slack.canRead = false;
    fake.slack.readRefusal = { kind: 'scope', message };
    render(<Transcript />);

    press('Send');

    await screen.findByText(title);
    screen.getByRole('button', { name: way });
    expect(fake.slack.posts).toEqual([]);
  });

  it('says it may have been sent, and offers to look, to send again or to discard', async () => {
    await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'lost';
    render(<Transcript />);

    press('Send');

    await screen.findByText(DOUBT);
    await screen.findByText('Reply for #payments');
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Open in Slack',
      'Send again',
      'Discard',
    ]);
    fake.slack.answer = 'yes';
    press('Send again');
    await cardGone();
    expect(fake.slack.posts).toHaveLength(2);
  });

  it('closes when the answer got lost and the message is there', async () => {
    await seedSlackDraft({ useAppStore });
    fake.slack.answer = 'lost-after-it-landed';
    render(<Transcript />);

    press('Send');

    await cardGone();
    expect(fake.slack.posts).toHaveLength(1);
  });

  it('opens the thread in Slack', async () => {
    await seedSlackDraft({ useAppStore });
    const opened: Array<unknown> = [];
    stubStoryInvoke({
      ...fake.handlers,
      open_url: (args: unknown) => {
        opened.push(args);
        return null;
      },
    });
    fake.slack.answer = 'lost';
    render(<Transcript />);
    press('Send');
    await screen.findByText(DOUBT);

    press('Open in Slack');

    await waitFor(() =>
      expect(opened).toEqual([
        { url: 'https://harborline.slack.com/archives/C-payments/p1700000000000100' },
      ]),
    );
  });

  it('says so when another window answered first, and posts nothing', async () => {
    await seedSlackDraft({ useAppStore });
    render(<Transcript />);
    await claimIntegrationDraft({
      db: storySqlite(),
      id: DRAFT_ID,
      body: DRAFT_BODY,
      sinceTs: SLACK_ROOT_TS,
    });

    press('Send');

    await screen.findByText('Already answered.');
    expect(screen.queryByRole('button')).toBeNull();
    expect(fake.slack.posts).toEqual([]);
  });
});

describe('the card of a reaction', () => {
  it('shows the emoji and adds it with one press', async () => {
    await seedSlackDraft({
      useAppStore,
      verb: 'reaction-add',
      target: { channelId: SLACK_CHANNEL, messageTs: SLACK_ROOT_TS },
      body: 'eyes',
    });
    render(<Transcript />);

    await screen.findByText('Reaction ready for #payments');
    screen.getByText('👀');
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    act(() => knowRights({ canReply: true, canReact: false }));
    screen.getByText("This key can't add reactions");
    expect(isFilled('Send')).toBe(false);
    screen.getByRole('button', { name: 'Let it react' });
    act(() => knowRights({ canReply: true, canReact: true }));
    press('Send');

    await cardGone();
    expect(fake.slack.reactions).toEqual([
      expect.objectContaining({ messageTs: SLACK_ROOT_TS, name: 'eyes' }),
    ]);
    expect(fake.slack.posts).toEqual([]);
  });
});
