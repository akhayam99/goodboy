// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { teamFeedOf } from '../../../../../store/slices/team/teamFeedOf';
import { teamThreadKeyOf } from '../../../../../store/slices/team/teamThreadKeyOf';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { remembered } from '../../../../tracker-create/remembered/remembered';
import { taskAnswers } from '../../../../tracker-create/testing/taskAnswers';
import { taskBindingOf } from '../../../../tracker-create/testing/taskBindingOf';
import { taskReaderProvider } from '../../../../tracker-create/testing/taskReaderProvider';
import { TEAM_TALK } from '../../../rows/TEAM_TALK';
import {
  ADA,
  ME,
  OMAR,
  channelOf,
  reachOf,
  said,
  threadOf,
  tsAt,
} from '../../../rows/testing/teamFixtures';
import { THREAD_WORDS } from '../../../work/testing/THREAD_WORDS';
import { TeamReaderPane } from '../TeamReaderPane';

type Sent = {
  readonly workspaceId: string;
  readonly draft: Readonly<Record<string, unknown>>;
};

type LinkArgs = {
  readonly channelId: string;
  readonly messageTs: string;
};

type DrawParams = {
  readonly threadTs?: string;
  readonly answers?: Readonly<Record<string, unknown>>;
};

const WAIT = { timeout: 10_000 };
const KEY = `ghp_${'a1B2c3D4e5'.repeat(4)}`;
const TEXTS = [
  `<@${ME}> refunds are one cent off`,
  'Your verification code is 914220.',
  `the key was ${KEY}`,
];
const MESSAGES = TEXTS.map((text, index) =>
  said({ at: index, by: index === 1 ? OMAR : ADA, text, ...(index > 0 && { thread: 0 }) }),
);
const linkOf = ({ channelId, messageTs }: LinkArgs): string =>
  `https://harborline.slack.com/archives/${channelId}/p${messageTs.replace('.', '')}`;

const sent: Array<Sent> = [];
const prompts: Array<string> = [];
const posted = vi.fn();
let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const partsOf = ({ threadTs = tsAt({ at: 0 }), replyAsks = 0 }) => (
  <ToastProvider>
    <TeamReaderPane
      workspaceId={workspaceId}
      thread={{ channelId: 'C1', threadTs }}
      row={null}
      words={THREAD_WORDS}
      now={0}
      replyAsks={replyAsks}
      askAsks={0}
      lookAsks={0}
      aside={{ isOpen: true, open: () => undefined, close: () => undefined }}
      isNarrow={false}
      actions={{
        later: async () => true,
        done: async () => true,
        follow: async () => undefined,
      }}
      onLeave={() => undefined}
      onBack={() => undefined}
    />
  </ToastProvider>
);

const feedOf = ({ threadTs = tsAt({ at: 0 }) }) => {
  const isTalk = threadTs === TEAM_TALK;
  const messages = isTalk ? MESSAGES.map((message) => ({ ...message, threadTs: null })) : MESSAGES;
  return teamFeedOf({
    workspaceId,
    person: { source: 'slack', teamId: 'T1', userId: ME },
    channels: [
      channelOf({
        readAt: 1,
        kind: isTalk ? 'direct' : 'public',
        withUserIds: isTalk ? [ADA] : [],
        messages,
        threads: isTalk ? [] : [threadOf({ messages })],
      }),
    ],
    threadFailures: [],
    reach: reachOf(),
    kept: { marks: [], channelReads: [], agentWrites: [] },
    now: 0,
    previous: null,
  });
};

const draw = ({ threadTs, answers = {} }: DrawParams = {}) => {
  stubStoryInvoke({
    ...taskAnswers,
    slack_get_permalink: linkOf,
    slack_reader_open_thread: () => undefined,
    slack_post_reply: posted,
    linear_create_issue: (args: Sent) => {
      sent.push(args);
      return taskAnswers.linear_create_issue();
    },
    summarize_session: (params: { readonly args: { readonly userMessage: string } }) => {
      prompts.push(params.args.userMessage);
      return taskAnswers.summarize_session();
    },
    ...answers,
  });
  useAppStore.setState({
    providers: [taskReaderProvider],
    teamFeeds: { [workspaceId]: feedOf({ ...(threadTs !== undefined && { threadTs }) }) },
    githubStatus: null,
    githubWorkspaceStatus: { [workspaceId]: null },
    workspaceIntegrations: { [workspaceId]: [taskBindingOf({ provider: 'linear', workspaceId })] },
  });
  return render(partsOf({ ...(threadTs !== undefined && { threadTs }) }));
};

const button = (name: string) => screen.getByRole('button', { name });
const openSheet = async () =>
  fireEvent.click(await screen.findByRole('button', { name: 'Create a task' }, WAIT));
const written = () => screen.findByText(/^Draft by Claude/, undefined, WAIT);
const title = () => screen.getByRole('textbox', { name: 'Title' });
const replyField = () => screen.findByRole('textbox', { name: /^Reply in/ }, WAIT);

const create = async () => {
  await written();
  fireEvent.click(await screen.findByRole('combobox', { name: 'Team' }, WAIT));
  fireEvent.click(await screen.findByRole('option', { name: 'Ledger' }, WAIT));
  await waitFor(() => expect(button('Create in Linear')).toHaveProperty('disabled', false), WAIT);
  await act(async () => {
    fireEvent.click(button('Create in Linear'));
  });
  await screen.findByText('LED-12 is created', undefined, WAIT);
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  workspaceId = nextWorkspaceId();
  sent.length = 0;
  prompts.length = 0;
  posted.mockClear();
  remembered.clear();
});

afterEach(() => {
  cleanup();
});

describe('a task from a thread', () => {
  it('asks nobody before the press, then reads the thread framed and without codes and keys', async () => {
    draw();
    await screen.findByRole('textbox', { name: 'Ask, only you see it' }, WAIT);
    expect(prompts).toEqual([]);

    await openSheet();
    await written();

    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('refunds are one cent off');
    expect(prompts[0]).toContain('a Slack message');
    expect(prompts[0]).not.toContain('914220');
    expect(prompts[0]).not.toContain(KEY);
  });

  it('sends the link of the first message, and the thread carries the key', async () => {
    draw();
    await openSheet();
    await create();

    const link = linkOf({ channelId: 'C1', messageTs: tsAt({ at: 0 }) });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ workspaceId, draft: { source: link } });
    expect(sent[0]?.draft['body']).toMatch(new RegExp(`${link}\\n\\n\\*Written by Goodboy\\*$`));
    fireEvent.click(button('Done'));
    button('Open LED-12');
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'Ask, only you see it' }),
    );
  });

  it('takes the last message for the link of a talk with no thread', async () => {
    draw({ threadTs: TEAM_TALK });
    await openSheet();
    await screen.findByText('Link to the messages in #payments-api', undefined, WAIT);
    await create();

    expect(sent[0]?.draft['body']).toContain(
      linkOf({ channelId: 'C1', messageTs: tsAt({ at: 2 }) }),
    );
  });

  it('opens the reply with the link after my own words, and sends nothing', async () => {
    draw();
    const place = { workspaceId, channelId: 'C1', threadTs: tsAt({ at: 0 }) };
    useAppStore.getState().writeTeamReply({ ...place, text: 'Found it.' });
    await openSheet();
    await create();
    fireEvent.click(button('Share it in the thread'));

    expect(await replyField()).toHaveProperty(
      'value',
      'Found it.\nLED-12 https://linear.app/harborline/issue/LED-12',
    );
    expect(posted).not.toHaveBeenCalled();
    expect(useAppStore.getState().teamReplies[teamThreadKeyOf(place)]?.draft).toBeNull();
  });

  it('keeps the title I typed while I answer the thread', async () => {
    const view = draw();
    await openSheet();
    await written();
    fireEvent.change(title(), { target: { value: 'My own title' } });

    view.rerender(partsOf({ replyAsks: 1 }));
    await replyField();
    fireEvent.change(await replyField(), { target: { value: 'on it' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Discard' }).at(0) ?? title());

    expect(await replyField()).toHaveProperty('value', '');
    expect(title()).toHaveProperty('value', 'My own title');
  });

  it('closes with Escape until I typed something', async () => {
    draw();
    await openSheet();
    await written();
    fireEvent.change(title(), { target: { value: 'My own title' } });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(title()).toHaveProperty('value', 'My own title');
    fireEvent.click(button('Discard'));

    await openSheet();
    await written();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull(), WAIT);
  });

  it('says so when Slack gives no link, asks no provider, and reads it again', async () => {
    let isBroken = true;
    draw({
      answers: {
        slack_get_permalink: (args: LinkArgs) => {
          if (isBroken) {
            throw { kind: 'http', message: 'timeout' };
          }
          return linkOf(args);
        },
      },
    });
    await openSheet();
    await screen.findByText("Slack didn't give the link of this thread.", undefined, WAIT);
    expect(prompts).toEqual([]);

    isBroken = false;
    fireEvent.click(button('Retry'));
    await written();
  });

  it('forgets the keys of a workspace whose Slack goes away', async () => {
    const place = { workspaceId, channelId: 'C1', threadTs: tsAt({ at: 0 }) };
    const task = { key: 'LED-12', url: 'https://linear.app/harborline/issue/LED-12' };
    const { withoutTeamDrafts } =
      await import('../../../../../store/slices/team/withoutTeamDrafts');
    await useAppStore.getState().noteTeamTask({ ...place, task });
    expect(useAppStore.getState().teamTasks[teamThreadKeyOf(place)]).toEqual(task);

    expect(withoutTeamDrafts({ state: useAppStore.getState(), workspaceId }).teamTasks).toEqual({});
  });
});
