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
import { teamThreadKeyOf } from '../../../../../store/slices/team/teamThreadKeyOf';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { remembered } from '../../../../tracker-create/remembered/remembered';
import { taskAnswers } from '../../../../tracker-create/testing/taskAnswers';
import { taskBindingOf } from '../../../../tracker-create/testing/taskBindingOf';
import { taskReaderProvider } from '../../../../tracker-create/testing/taskReaderProvider';
import { TEAM_TALK } from '../../../rows/TEAM_TALK';
import { ADA, ME, OMAR, said, tsAt } from '../../../rows/testing/teamFixtures';
import { teamSpotOf } from '../../../view/teamSpotOf';
import { threadMessageOf } from '../../../work/testing/threadMessageOf';
import { THREAD_WORDS } from '../../../work/testing/THREAD_WORDS';
import { TeamDock } from '../TeamDock';
import { TeamReaderBar } from '../TeamReaderBar';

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
  threadMessageOf({ message: said({ at: index, by: index === 1 ? OMAR : ADA, text }) }),
);
const linkOf = ({ channelId, messageTs }: LinkArgs): string =>
  `https://harborline.slack.com/archives/${channelId}/p${messageTs.replace('.', '')}`;

const sent: Array<Sent> = [];
const prompts: Array<string> = [];
const posted = vi.fn();
let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const partsOf = ({ threadTs = tsAt({ at: 0 }), replyAsks = 0 }) => {
  const thread = { channelId: 'C1', threadTs };
  const spot = teamSpotOf({ channelId: 'C1', words: THREAD_WORDS });
  return (
    <ToastProvider>
      <TeamReaderBar
        workspaceId={workspaceId}
        thread={thread}
        row={null}
        spot={spot}
        peopleCount={2}
        actions={{
          later: async () => true,
          done: async () => true,
          follow: async () => undefined,
        }}
        onLeave={() => undefined}
        onBack={() => undefined}
      />
      <TeamDock
        workspaceId={workspaceId}
        thread={thread}
        spot={spot}
        messages={MESSAGES}
        words={THREAD_WORDS}
        isWholeRead
        replyAsks={replyAsks}
        refusedReaction={null}
        onMended={() => undefined}
        onSent={() => undefined}
      />
    </ToastProvider>
  );
};

const draw = ({ threadTs, answers = {} }: DrawParams = {}) => {
  stubStoryInvoke({
    ...taskAnswers,
    slack_get_permalink: linkOf,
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
    githubStatus: null,
    githubWorkspaceStatus: { [workspaceId]: null },
    workspaceIntegrations: { [workspaceId]: [taskBindingOf({ provider: 'linear', workspaceId })] },
  });
  return render(partsOf({ ...(threadTs !== undefined && { threadTs }) }));
};

const button = (name: string) => screen.getByRole('button', { name });
const openSheet = () => fireEvent.click(button('Create a task'));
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
    await screen.findByRole('textbox', { name: 'Ask about this thread' }, WAIT);
    expect(prompts).toEqual([]);

    openSheet();
    await written();

    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('refunds are one cent off');
    expect(prompts[0]).toContain('a Slack message');
    expect(prompts[0]).not.toContain('914220');
    expect(prompts[0]).not.toContain(KEY);
  });

  it('sends the link of the first message, and the thread carries the key', async () => {
    draw();
    openSheet();
    await create();

    const link = linkOf({ channelId: 'C1', messageTs: tsAt({ at: 0 }) });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ workspaceId, draft: { source: link } });
    expect(sent[0]?.draft['body']).toMatch(new RegExp(`${link}\\n\\n\\*Written by Goodboy\\*$`));
    fireEvent.click(button('Done'));
    button('Open LED-12');
    expect(document.activeElement).toBe(button('Reply'));
  });

  it('takes the last message for the link of a talk with no thread', async () => {
    draw({ threadTs: TEAM_TALK });
    openSheet();

    await screen.findByText(
      linkOf({ channelId: 'C1', messageTs: tsAt({ at: 2 }) }),
      undefined,
      WAIT,
    );
  });

  it('opens the reply with the link after my own words, and sends nothing', async () => {
    draw();
    const place = { workspaceId, channelId: 'C1', threadTs: tsAt({ at: 0 }) };
    useAppStore.getState().writeTeamReply({ ...place, text: 'Found it.' });
    openSheet();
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
    openSheet();
    await written();
    fireEvent.change(title(), { target: { value: 'My own title' } });

    view.rerender(partsOf({ replyAsks: 1 }));
    await replyField();
    fireEvent.click(screen.getAllByRole('button', { name: 'Discard' }).at(-1) ?? title());

    await waitFor(() => expect(screen.queryByRole('textbox', { name: /^Reply in/ })).toBeNull());
    expect(title()).toHaveProperty('value', 'My own title');
  });

  it('closes with Escape until I typed something', async () => {
    draw();
    openSheet();
    await written();
    fireEvent.change(title(), { target: { value: 'My own title' } });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(title()).toHaveProperty('value', 'My own title');
    fireEvent.click(button('Discard'));

    openSheet();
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
    openSheet();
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
    useAppStore.getState().noteTeamTask({ ...place, task });
    expect(useAppStore.getState().teamTasks[teamThreadKeyOf(place)]).toEqual(task);

    expect(withoutTeamDrafts({ state: useAppStore.getState(), workspaceId }).teamTasks).toEqual({});
  });
});
