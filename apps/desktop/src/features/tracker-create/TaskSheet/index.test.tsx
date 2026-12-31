// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { IntegrationBinding, WorkspaceId } from '@goodboy/types';
import { nextProjectId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
  emptyOverrides,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { remembered } from '../remembered/remembered';
import { taskAnswers } from '../testing/taskAnswers';
import { taskBindingOf } from '../testing/taskBindingOf';
import { taskReaderProvider } from '../testing/taskReaderProvider';
import { taskSourceFixture } from '../testing/taskSourceFixture';
import type { TaskPlace, TaskSource } from '../trackerCreateTypes';
import { TaskSheet } from './index';

type Sent = {
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly draft: Readonly<Record<string, unknown>>;
};

type ShowParams = {
  readonly answers?: Readonly<Record<string, unknown>>;
  readonly source?: Partial<TaskSource>;
  readonly bindings?: ReadonlyArray<IntegrationBinding>;
  readonly hasGithub?: boolean;
  readonly onShare?: (params: { readonly text: string }) => void;
};

type RefusalParams = {
  readonly kind: string;
  readonly extra?: Readonly<Record<string, string>>;
};

const WAIT = { timeout: 10_000 };
const THREAD = 'https://harborline.slack.com/archives/C0PAYMENTS/p1766999000000100';
const sent: Array<Sent> = [];
const prompts: Array<string> = [];
let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const refusal = ({ kind, extra = {} }: RefusalParams) => ({ kind, message: 'no', ...extra });

const LOST = { ...taskAnswers.linear_create_issue(), isPersonLost: true };

const placesOf = (places: ReadonlyArray<TaskPlace>) => ({ places, isCut: false });

const linear = () => taskBindingOf({ provider: 'linear', workspaceId });

const show = ({ answers = {}, source, bindings, hasGithub = false, onShare }: ShowParams = {}) => {
  stubStoryInvoke({
    ...taskAnswers,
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
    githubWorkspaceStatus: {
      [workspaceId]: hasGithub ? { mode: 'gh-cli', available: true } : null,
    },
    workspaceIntegrations: { [workspaceId]: bindings ?? [linear()] },
  });
  return render(
    <TaskSheet
      source={taskSourceFixture({ workspaceId, ...(source !== undefined && { source }) })}
      onClose={() => undefined}
      {...(onShare !== undefined && { onShare })}
    />,
  );
};

const pick = async ({ field, name }: { readonly field: string; readonly name: string }) => {
  await waitFor(
    () => expect(screen.getByRole('combobox', { name: field }).ariaBusy).not.toBe('true'),
    WAIT,
  );
  fireEvent.click(screen.getByRole('combobox', { name: field }));
  fireEvent.click(await screen.findByRole('option', { name }, WAIT));
};

const createButton = () => screen.getByRole('button', { name: /^Create/ });

const ready = async () => {
  await screen.findByText('Draft by Claude, from this thread', undefined, WAIT);
  await pick({ field: 'Team', name: 'Ledger' });
  await waitFor(() => expect(createButton()).toHaveProperty('disabled', false), WAIT);
};

const press = async () => {
  await act(async () => {
    fireEvent.click(createButton());
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  workspaceId = nextWorkspaceId();
  sent.length = 0;
  prompts.length = 0;
  remembered.clear();
});

afterEach(() => {
  cleanup();
});

describe('what is sent', () => {
  it('sends the title and the text on the sheet with the ending drawn under it', async () => {
    show();
    await ready();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Round both\ntotals' } });
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'One cent off.' } });
    await pick({ field: 'Person', name: 'Luca Prim' });
    screen.getByText('Link to the thread in #payments-api');
    screen.getByText('Written by Goodboy');
    expect(screen.queryByText(THREAD)).toBeNull();
    await press();

    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      workspaceId,
      projectId: null,
      draft: {
        container: 'team-ledger',
        title: 'Round both totals',
        body: `One cent off.\n\n${THREAD}\n\n*Written by Goodboy*`,
        assigneeId: 'luca-prim',
        source: THREAD,
        knownUrls: [],
      },
    });
    await screen.findByText('LED-12 is created', undefined, WAIT);
  });

  it('leaves the attribution out when the workspace has it off', async () => {
    useAppStore.setState({
      workspaceOverrides: { [workspaceId]: { ...emptyOverrides, attributionFooter: false } },
    });
    show();
    await ready();
    expect(screen.queryByText('Written by Goodboy')).toBeNull();
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'One cent off.' } });
    await press();

    expect(sent[0]?.draft['body']).toBe(`One cent off.\n\n${THREAD}`);
  });

  it('goes to the workspace of the source when another one is open', async () => {
    show();
    await ready();
    useAppStore.setState({ currentWorkspaceId: nextWorkspaceId() });
    await press();

    expect(sent[0]?.workspaceId).toBe(workspaceId);
  });

  it('makes one task from two presses', async () => {
    show();
    await ready();
    const button = createButton();
    await act(async () => {
      button.click();
      button.click();
    });

    expect(sent).toHaveLength(1);
  });

  it('holds a title of 400 characters until it is short enough', async () => {
    show();
    await ready();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'a'.repeat(400) } });

    screen.getByText('The title can have 250 characters. This one has 400.');
    expect(createButton()).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'a'.repeat(250) } });
    expect(createButton()).toHaveProperty('disabled', false);
  });
});

describe('the draft', () => {
  it('gives the reader the framed quote of its source and says what it holds', async () => {
    const quoteName = 'the first and the last 48 messages';
    show({ source: { quote: 'A framed quote.', quoteName } });
    await screen.findByText(`Draft by Claude, from ${quoteName}`, undefined, WAIT);

    expect(prompts).toEqual(['A framed quote.']);
  });

  it('never writes over what the person typed while it was written', async () => {
    let finish: () => void = () => undefined;
    show({
      answers: {
        summarize_session: async () => {
          await new Promise<void>((resolve) => {
            finish = resolve;
          });
          return taskAnswers.summarize_session();
        },
      },
    });
    await screen.findByText('Claude is writing…', undefined, WAIT);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My own title' } });
    await act(async () => finish());
    await screen.findByText('Draft by Claude, from this thread', undefined, WAIT);

    expect(screen.getByLabelText('Title')).toHaveProperty('value', 'My own title');
    expect(screen.getByLabelText('Text')).toHaveProperty(
      'value',
      expect.stringContaining('one cent off'),
    );
  });

  it('creates from my own title and text without the draft, and a late one changes nothing', async () => {
    let finish: () => void = () => undefined;
    let answer: () => void = () => undefined;
    show({
      answers: {
        summarize_session: async () => {
          await new Promise<void>((resolve) => {
            finish = resolve;
          });
          return taskAnswers.summarize_session();
        },
        linear_create_issue: async (args: Sent) => {
          sent.push(args);
          await new Promise<void>((resolve) => {
            answer = resolve;
          });
          return taskAnswers.linear_create_issue();
        },
      },
    });
    await screen.findByText('Claude is writing…', undefined, WAIT);
    await pick({ field: 'Team', name: 'Ledger' });
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My own title' } });
    expect(createButton()).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'My own text' } });
    expect(createButton()).toHaveProperty('disabled', false);
    expect(screen.queryByText('Claude is writing…')).toBeNull();
    await press();
    await act(async () => finish());

    expect(screen.queryByText(/^Draft by/)).toBeNull();
    expect(screen.getByLabelText('Title')).toHaveProperty('value', 'My own title');
    expect(screen.getByLabelText('Text')).toHaveProperty('value', 'My own text');
    expect(sent[0]?.draft).toMatchObject({
      title: 'My own title',
      body: expect.stringContaining('My own text'),
    });
    await act(async () => answer());
    await screen.findByText('LED-12 is created', undefined, WAIT);
  });

  it('says nothing of a draft that failed late under my own words', async () => {
    let finish: () => void = () => undefined;
    show({
      answers: {
        summarize_session: async () => {
          await new Promise<void>((resolve) => {
            finish = resolve;
          });
          return { stdout: '', stderr: '', exitCode: 1 };
        },
      },
    });
    await screen.findByText('Claude is writing…', undefined, WAIT);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My own title' } });
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'My own text' } });
    await act(async () => finish());

    expect(screen.queryByText('No provider could write this.')).toBeNull();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: '' } });
    expect(screen.queryByText(/writing…|^Draft by/)).toBeNull();
  });

  it('lets the person write when no provider could, and try again', async () => {
    let isBroken = true;
    show({
      answers: {
        summarize_session: () =>
          isBroken ? { stdout: '', stderr: '', exitCode: 1 } : taskAnswers.summarize_session(),
      },
    });
    await screen.findByText('No provider could write this.', undefined, WAIT);
    expect(screen.getByLabelText('Title')).toHaveProperty(
      'value',
      'Refunds on two invoices are one cent off',
    );
    isBroken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('Draft by Claude, from this thread', undefined, WAIT);
    expect(screen.getByLabelText('Title')).toHaveProperty(
      'value',
      'Round refunds on the invoice total',
    );
  });
});

describe('the title without a draft', () => {
  it('pings nobody with the words of the one who wrote', async () => {
    show({
      source: { title: '@channel /close the refund, @nora-vale' },
      answers: { summarize_session: { stdout: '', stderr: '', exitCode: 1 } },
    });
    await screen.findByText('No provider could write this.', undefined, WAIT);

    expect(screen.getByLabelText('Title')).toHaveProperty(
      'value',
      'channel /close the refund, nora-vale',
    );
  });
});

describe('when the host does not say yes', () => {
  it('says it does not know after a lost answer, and finds the task on the next press', async () => {
    let round = 0;
    show({
      answers: {
        linear_create_issue: () => {
          round += 1;
          throw round === 1
            ? refusal({ kind: 'unconfirmed' })
            : refusal({
                kind: 'already_made',
                extra: { key: 'LED-12', url: 'https://linear.app/harborline/issue/LED-12' },
              });
        },
      },
    });
    await ready();
    await press();
    await screen.findByText('Linear may have created this task', undefined, WAIT);
    screen.getByRole('button', { name: 'Open Linear' });
    fireEvent.click(screen.getByRole('button', { name: 'Create again' }));

    await screen.findByText('LED-12 is created', undefined, WAIT);
    expect(round).toBe(2);
  });

  it('keeps the doubt on its own host when another one is picked', async () => {
    show({
      bindings: [linear(), taskBindingOf({ provider: 'gitlab', workspaceId })],
      answers: {
        linear_create_issue: () => {
          throw refusal({ kind: 'unconfirmed' });
        },
      },
    });
    await ready();
    await press();
    await screen.findByRole('button', { name: 'Create again' }, WAIT);
    fireEvent.click(screen.getByRole('tab', { name: /GitLab/ }));

    screen.getByText('Linear may have created this task');
    screen.getByRole('button', { name: 'Create in GitLab' });
  });

  it('shows the task another window made and asks before a second one', async () => {
    const other = { key: 'LED-12', url: 'https://linear.app/harborline/issue/LED-12' };
    const known: Array<unknown> = [];
    show({
      answers: {
        linear_create_issue: ({ draft }: Sent) => {
          known.push(draft['knownUrls']);
          if (known.length === 1) {
            throw refusal({ kind: 'already_made', extra: other });
          }
          return { key: 'LED-13', url: 'https://linear.app/harborline/issue/LED-13' };
        },
      },
    });
    await ready();
    await press();
    await screen.findByText('This thread already has a task', undefined, WAIT);
    screen.getByRole('button', { name: 'Open LED-12' });
    await press();

    await screen.findByText('LED-13 is created', undefined, WAIT);
    expect(known).toEqual([[], [other.url]]);
  });

  it.each([
    ['read_only', 'This Linear key can only read'],
    ['bad_key', 'Linear refused your key'],
    ['denied', "You can't create a task in Ledger."],
    ['rate_limited', 'Linear asks to wait a moment. Nothing was created.'],
    ['unreachable', "Linear doesn't answer. Nothing was created."],
    ['refused', 'Linear refused this: no'],
    ['busy', 'This task is already being created.'],
  ] as const)('words %s and keeps what was written', async (kind, text) => {
    show({
      answers: {
        linear_create_issue: () => {
          throw refusal({ kind });
        },
      },
    });
    await ready();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My own title' } });
    await press();

    await screen.findByText(text, undefined, WAIT);
    expect(screen.getByLabelText('Title')).toHaveProperty('value', 'My own title');
    expect(createButton()).toHaveProperty('disabled', false);
  });

  it('reads the teams again after a failure', async () => {
    let isBroken = true;
    show({
      answers: {
        linear_issue_places: () => {
          if (isBroken) {
            throw refusal({ kind: 'http' });
          }
          return taskAnswers.linear_issue_places();
        },
      },
    });
    await screen.findByText("Linear doesn't answer.", undefined, WAIT);
    isBroken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await pick({ field: 'Team', name: 'Payments' });
  });
});

describe('where it goes', () => {
  it('offers no person on GitHub, and asks for nobody', async () => {
    const asked: Array<string> = [];
    const heard = ({ command }: { readonly command: string }) => {
      asked.push(command);
      return taskAnswers.gitlab_issue_people();
    };
    show({
      bindings: [taskBindingOf({ provider: 'gitlab', workspaceId })],
      hasGithub: true,
      answers: {
        gitlab_issue_people: () => heard({ command: 'gitlab_issue_people' }),
        github_issue_people: () => heard({ command: 'github_issue_people' }),
        gh_run: () => heard({ command: 'gh_run' }),
        github_create_issue: (args: Sent) => {
          sent.push(args);
          return taskAnswers.github_create_issue();
        },
      },
    });
    await pick({ field: 'Project', name: 'harborline/ledger-core' });
    await pick({ field: 'Person', name: 'Luca Prim' });
    fireEvent.click(screen.getByRole('tab', { name: /GitHub/ }));
    await pick({ field: 'Repository', name: 'harborline/ledger-core' });
    await waitFor(() => expect(createButton()).toHaveProperty('disabled', false), WAIT);
    expect(screen.queryByRole('combobox', { name: 'Person' })).toBeNull();
    expect(screen.queryByText('Person')).toBeNull();
    await press();

    await screen.findByText('ledger-core#15 is created', undefined, WAIT);
    expect(screen.queryByText(/assigned/)).toBeNull();
    expect(sent.map(({ draft }) => draft['assigneeId'])).toEqual([null]);
    expect(asked).toEqual(['gitlab_issue_people']);
  });

  it('shows the tasks this thread already has', async () => {
    show({
      answers: {
        issues_made_from: [{ key: 'LED-9', url: 'https://linear.app/harborline/issue/LED-9' }],
      },
    });

    await screen.findByText('This thread already has a task', undefined, WAIT);
    screen.getByRole('button', { name: 'Open LED-9' });
  });

  it('stops at a field Jira wants and the sheet does not have', async () => {
    show({
      bindings: [taskBindingOf({ provider: 'jira', workspaceId })],
      answers: {
        jira_issue_kind: { typeId: '1', typeName: 'Task', needs: ['Area'], isPersonNeeded: false },
      },
    });

    await screen.findByText('ledger-core needs Area', undefined, WAIT);
    expect(createButton()).toHaveProperty('disabled', true);
  });

  it('waits for a person when the Jira project wants one', async () => {
    show({
      bindings: [taskBindingOf({ provider: 'jira', workspaceId })],
      answers: {
        jira_issue_kind: { typeId: '1', typeName: 'Task', needs: [], isPersonNeeded: true },
      },
    });
    await screen.findByText('ledger-core needs a person.', undefined, WAIT);
    expect(createButton()).toHaveProperty('disabled', true);
    await pick({ field: 'Person', name: 'Nora Vale' });

    await waitFor(() => expect(createButton()).toHaveProperty('disabled', false), WAIT);
  });

  it('remembers the team per channel and not for another one', async () => {
    const first = show();
    await ready();
    await press();
    await screen.findByText('LED-12 is created', undefined, WAIT);
    first.unmount();
    const same = show({ source: { permalink: `${THREAD}9` } });
    await waitFor(
      () => expect(screen.getByRole('combobox', { name: 'Team' }).textContent).toBe('Ledger'),
      WAIT,
    );
    same.unmount();
    show({ source: { permalink: 'https://harborline.slack.com/archives/C0OTHER/p1' } });
    await waitFor(
      () => expect(screen.getByRole('combobox', { name: 'Team' }).textContent).toBe('Choose'),
      WAIT,
    );
  });

  it('offers a repository of the workspace the host list leaves out', async () => {
    useAppStore.setState({
      projects: [
        buildStoryProject({
          id: nextProjectId(),
          workspaceId,
          name: 'notify-relay',
          rootPath: '/repo/notify-relay',
        }),
      ],
    });
    show({
      bindings: [],
      hasGithub: true,
      answers: {
        worktree_remote_url: 'git@github.com:acme/notify-relay.git',
        gh_run: { stdout: '{"visibility":"PRIVATE"}', stderr: '', exitCode: 0 },
      },
    });

    await waitFor(
      () =>
        expect(screen.getByRole('combobox', { name: 'Repository' }).textContent).toBe(
          'acme/notify-relay',
        ),
      WAIT,
    );
  });

  describe('from words that are not public', () => {
    const placeField = ({ name }: { readonly name: string }) =>
      screen.getByRole('combobox', { name });
    const settled = async ({ name }: { readonly name: string }) => {
      await waitFor(() => expect(placeField({ name })).toHaveProperty('disabled', false), WAIT);
      await waitFor(() => expect(placeField({ name }).ariaBusy).not.toBe('true'), WAIT);
      await screen.findByText(/^Draft by Claude/, undefined, WAIT);
    };

    it('chooses no repository by itself, not even the only one', async () => {
      show({
        source: { isPublic: false },
        bindings: [],
        hasGithub: true,
        answers: {
          github_issue_places: placesOf([
            { id: 'harborline/ledger-core', name: 'harborline/ledger-core', isPublic: true },
          ]),
        },
      });
      await settled({ name: 'Repository' });

      expect(placeField({ name: 'Repository' }).textContent).toBe('Choose');
      expect(createButton()).toHaveProperty('disabled', true);
      await pick({ field: 'Repository', name: 'harborline/ledger-core' });
      await waitFor(() => expect(createButton()).toHaveProperty('disabled', false), WAIT);
    });

    it('chooses neither the project of the connection nor the one used last', async () => {
      const jira = taskBindingOf({ provider: 'jira', workspaceId });
      const first = show({ source: { isPublic: false }, bindings: [jira] });
      await settled({ name: 'Project' });
      expect(placeField({ name: 'Project' }).textContent).toBe('Choose');
      await pick({ field: 'Project', name: 'ledger-core' });
      await waitFor(() => expect(createButton()).toHaveProperty('disabled', false), WAIT);
      await press();
      await screen.findByText('LED-13 is created', undefined, WAIT);
      first.unmount();

      show({ source: { isPublic: false, permalink: `${THREAD}9` }, bindings: [jira] });
      await settled({ name: 'Project' });
      expect(placeField({ name: 'Project' }).textContent).toBe('Choose');
    });
  });

  describe('a place that is public', () => {
    const LINE = 'This repository is public.';
    const placeOf = (isPublic: boolean | null) => ({
      id: 'harborline/ledger-core',
      name: 'harborline/ledger-core',
      isPublic,
    });
    const ownProject = () =>
      useAppStore.setState({
        projects: [
          buildStoryProject({
            id: nextProjectId(),
            workspaceId,
            name: 'notify-relay',
            rootPath: '/repo/notify-relay',
          }),
        ],
      });
    const chosen = async (name: string) =>
      waitFor(
        () => expect(screen.getByRole('combobox', { name: 'Repository' }).textContent).toBe(name),
        WAIT,
      );

    it('says so when the host said it', async () => {
      show({
        bindings: [],
        hasGithub: true,
        answers: { github_issue_places: placesOf([placeOf(true)]) },
      });

      await chosen('harborline/ledger-core');
      screen.getByText(LINE);
    });

    it.each([[false], [null]])('says nothing when the host said %s', async (isPublic) => {
      show({
        bindings: [taskBindingOf({ provider: 'gitlab', workspaceId })],
        answers: { gitlab_issue_places: placesOf([placeOf(isPublic)]) },
      });
      await screen.findByText(/^Draft by Claude/, undefined, WAIT);
      await waitFor(
        () =>
          expect(screen.getByRole('combobox', { name: 'Project' }).textContent).toBe(
            'harborline/ledger-core',
          ),
        WAIT,
      );

      expect(screen.queryByText(/is public/)).toBeNull();
    });

    it('keeps what the host said of a repository of the workspace', async () => {
      ownProject();
      show({
        bindings: [],
        hasGithub: true,
        answers: {
          worktree_remote_url: 'git@github.com:harborline/Ledger-Core.git',
          github_issue_places: placesOf([placeOf(true)]),
        },
      });

      await chosen('harborline/ledger-core');
      screen.getByText(LINE);
    });

    it('asks GitHub about a repository its list leaves out', async () => {
      const asked: Array<unknown> = [];
      ownProject();
      show({
        bindings: [],
        hasGithub: true,
        answers: {
          worktree_remote_url: 'git@github.com:acme/notify-relay.git',
          gh_run: ({ args }: { readonly args: ReadonlyArray<string> }) => {
            asked.push(args);
            return { stdout: '{"visibility":"PUBLIC"}', stderr: '', exitCode: 0 };
          },
        },
      });

      await chosen('acme/notify-relay');
      await screen.findByText(LINE, undefined, WAIT);
      expect(asked).toEqual([['repo', 'view', 'acme/notify-relay', '--json', 'visibility']]);
    });

    it('guesses nothing when GitHub does not answer about it', async () => {
      ownProject();
      show({
        bindings: [],
        hasGithub: true,
        answers: {
          worktree_remote_url: 'git@github.com:acme/notify-relay.git',
          gh_run: { stdout: '', stderr: 'HTTP 502', exitCode: 1 },
        },
      });
      await chosen('acme/notify-relay');
      await screen.findByText(/^Draft by Claude/, undefined, WAIT);

      expect(screen.queryByText(LINE)).toBeNull();
      expect(createButton()).toHaveProperty('disabled', false);
    });
  });

  it.each([
    ['linear', 'Not every team is listed.'],
    ['jira', 'Not every project is listed.'],
    ['gitlab', 'Not every project is listed.'],
  ] as const)('says that the list of %s was cut', async (provider, line) => {
    const command = `${provider}_issue_places` as const;
    show({
      bindings: [taskBindingOf({ provider, workspaceId })],
      answers: { [command]: { ...taskAnswers[command](), isCut: true } },
    });
    await screen.findByText(line, undefined, WAIT);
    cleanup();

    show({ bindings: [taskBindingOf({ provider, workspaceId })] });
    await screen.findByText(/^Draft by Claude/, undefined, WAIT);
    expect(screen.queryByText(line)).toBeNull();
  });

  it.each([
    [true, 'Nobody was assigned.'],
    [false, null],
  ] as const)('tells when the person was lost (%s)', async (isPersonLost, line) => {
    show({
      answers: {
        linear_create_issue: () => ({ ...taskAnswers.linear_create_issue(), isPersonLost }),
      },
    });
    await ready();
    await pick({ field: 'Person', name: 'Luca Prim' });
    await press();
    await screen.findByText('LED-12 is created', undefined, WAIT);

    expect(screen.queryByText(/assigned/)?.textContent ?? null).toBe(line);
  });

  it('tells it too when the task was found after a doubt', async () => {
    let round = 0;
    show({
      answers: {
        linear_create_issue: () => {
          round += 1;
          throw round === 1
            ? refusal({ kind: 'unconfirmed' })
            : { ...refusal({ kind: 'already_made' }), ...LOST };
        },
      },
    });
    await ready();
    await press();
    fireEvent.click(await screen.findByRole('button', { name: 'Create again' }, WAIT));

    await screen.findByText('LED-12 is created', undefined, WAIT);
    screen.getByText('Nobody was assigned.');
  });

  it('asks for a connection when no host is there', async () => {
    show({ bindings: [] });

    await screen.findByText('Connect Linear, Jira, GitLab or GitHub to create a task.');
  });

  it('never says no host is there before the hosts are read', () => {
    stubStoryInvoke({ ...taskAnswers, gh_status: () => new Promise(() => undefined) });
    useAppStore.setState({
      workspaceIntegrations: {},
      githubWorkspaceStatus: {},
      loadIntegrations: () => new Promise<void>(() => undefined),
      refreshGithubConnection: () => new Promise<never>(() => undefined),
    });
    render(<TaskSheet source={taskSourceFixture({ workspaceId })} onClose={() => undefined} />);

    expect(screen.queryByText(/^Connect Linear/)).toBeNull();
  });

  it('says the connections could not be read, and reads them again', async () => {
    let isBroken = true;
    stubStoryInvoke({ ...taskAnswers });
    useAppStore.setState({
      providers: [taskReaderProvider],
      workspaceIntegrations: {},
      githubWorkspaceStatus: { [workspaceId]: null },
      loadIntegrations: async () => {
        if (isBroken) {
          throw new Error('The database is locked');
        }
        useAppStore.setState({ workspaceIntegrations: { [workspaceId]: [linear()] } });
      },
    });
    render(<TaskSheet source={taskSourceFixture({ workspaceId })} onClose={() => undefined} />);
    await screen.findByText("The connections couldn't be read.", undefined, WAIT);
    expect(screen.queryByText(/^Connect Linear/)).toBeNull();
    isBroken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await pick({ field: 'Team', name: 'Ledger' });
    expect(screen.queryByText("The connections couldn't be read.")).toBeNull();
  });

  it('hands the key and the link to the reply and sends nothing itself', async () => {
    const shared: Array<string> = [];
    show({ onShare: ({ text }) => shared.push(text) });
    await ready();
    await press();
    fireEvent.click(await screen.findByRole('button', { name: 'Share it in the thread' }, WAIT));

    expect(shared).toEqual(['LED-12 https://linear.app/harborline/issue/LED-12']);
    expect(sent).toHaveLength(1);
  });
});
