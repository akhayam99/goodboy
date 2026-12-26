// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { GithubRight } from '../../../integrations/github/signIn';
import { GithubConnect } from './index';

type Status = {
  readonly available: boolean;
  readonly mode: string;
  readonly version: string;
  readonly user: string | null;
  readonly scopes: ReadonlyArray<string>;
};

const ABSENT: Status = {
  available: true,
  mode: 'absent',
  version: '2.102.0',
  user: null,
  scopes: [],
};
const SIGNED_IN = { ...ABSENT, mode: 'gh-cli', user: 'robin-hale' };
const NO_TOOL = { ...ABSENT, available: false };
const TICKET = {
  runId: 'run-1',
  code: 'WDJB-MJHT',
  url: 'https://github.com/login/device',
  isShared: false,
};
const PROOF = {
  user: 'robin-hale',
  name: 'Robin Hale',
  scopes: ['gist', 'read:org', 'repo'],
  repo: { name: 'northwind/payments-api', canPush: true },
  issueCount: 3,
  issues: [{ number: 212, title: 'Retried webhooks post a second credit' }],
};
const REPO = 'northwind/payments-api';

type Outcome = 'done' | 'expired' | 'denied' | 'otherAccount' | 'noAnswer' | 'failed';

type ShowParams = {
  readonly repo?: string | null;
  readonly right?: GithubRight | null;
  readonly shouldAskAtOnce?: boolean;
};

type WireParams = {
  readonly status?: Status;
  readonly proof?: unknown;
};

const onDone = vi.fn();
const onClose = vi.fn();
let useAppStore: StoryStore;
let status: unknown = ABSENT;
let finish: (outcome: Outcome) => void = () => undefined;

const wire = ({ status: first = ABSENT, proof = PROOF }: WireParams = {}): void => {
  status = first;
  stubStoryInvoke({
    gh_status: () => status,
    gh_sign_in_start: TICKET,
    gh_sign_in_wait: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
    gh_sign_in_cancel: null,
    gh_account_proof: proof,
    gh_install_way: 'homebrew',
    gh_install: true,
    gh_set_token: SIGNED_IN,
    open_url: null,
  });
};

const show = ({ repo = null, right = null, shouldAskAtOnce = true }: ShowParams = {}) =>
  render(
    <GithubConnect
      workspaceId={null}
      repo={repo}
      right={right}
      why={null}
      hasHead
      isFlat={false}
      shouldTakeFocus
      shouldAskAtOnce={shouldAskAtOnce}
      onDone={onDone}
      onClose={onClose}
    />,
  );

const callsOf = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ sweepRequests: async () => undefined });
  onDone.mockClear();
  onClose.mockClear();
  wire();
});

afterEach(cleanup);

describe('GithubConnect', () => {
  it('copies the code, opens GitHub and comes back by itself with the proof', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    show({ repo: REPO });
    await screen.findByText('WDJB-MJHT');
    fireEvent.click(screen.getByRole('button', { name: 'Copy and open GitHub' }));
    expect(writeText).toHaveBeenCalledWith('WDJB-MJHT');
    await waitFor(() => expect(callsOf('open_url')).toHaveLength(1));
    await screen.findByText('Waiting for you on github.com');
    screen.getByText('Code WDJB-MJHT is copied');

    status = SIGNED_IN;
    await act(async () => finish('done'));
    await screen.findByText('northwind/payments-api, to read and to push');
    screen.getByText('3 open issues are yours');
    expect(useAppStore.getState().githubStatus?.user).toBe('robin-hale');
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce(), { timeout: 2500 });
  });

  it('asks GitHub for nothing before the person presses, on a page', async () => {
    show({ shouldAskAtOnce: false });
    await screen.findByRole('button', { name: 'Sign in to GitHub' });
    expect(callsOf('gh_sign_in_start')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to GitHub' }));
    await screen.findByText('WDJB-MJHT');
  });

  it('uses the account this Mac already has, with no question', async () => {
    wire({ status: SIGNED_IN });
    show();
    await screen.findByText('Signed in as robin-hale');
    expect(callsOf('gh_sign_in_start')).toHaveLength(0);
  });

  it.each([
    ['expired', 'The code ran out'],
    ['denied', 'You said no on github.com'],
    ['noAnswer', "github.com didn't answer"],
    ['failed', "The sign in didn't finish"],
  ] as const)('says how it ended when it is %s, and tries again', async (outcome, words) => {
    show();
    await screen.findByText('WDJB-MJHT');
    await act(async () => finish(outcome));
    await screen.findByText(words);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('WDJB-MJHT');
    expect(callsOf('gh_sign_in_start')).toHaveLength(2);
  });

  it('lets the sign in go when the frame closes', async () => {
    const view = show();
    await screen.findByText('WDJB-MJHT');
    view.unmount();
    expect(callsOf('gh_sign_in_cancel')[0]?.[1]).toEqual({ runId: 'run-1' });
  });

  it('installs the GitHub CLI first when this Mac has none, and goes on', async () => {
    wire({ status: NO_TOOL });
    show();
    await screen.findByText('Install the GitHub CLI');
    status = ABSENT;
    fireEvent.click(screen.getByRole('button', { name: 'Install' }));
    await screen.findByText('WDJB-MJHT');
    expect(callsOf('gh_install')).toHaveLength(1);
  });

  it('opens the page of the GitHub CLI without Homebrew, and looks again on the way back', async () => {
    wire({ status: NO_TOOL });
    stubStoryInvoke({
      gh_status: () => status,
      gh_install_way: 'page',
      gh_sign_in_start: TICKET,
      gh_sign_in_wait: () => new Promise(() => undefined),
      gh_sign_in_cancel: null,
    });
    show();
    await screen.findByRole('button', { name: 'Open cli.github.com' });
    status = ABSENT;
    fireEvent.focus(window);
    await screen.findByText('WDJB-MJHT');
  });

  it('names the missing right and asks for that one only', async () => {
    wire({ status: SIGNED_IN });
    show({ repo: REPO, right: 'workflow' });
    await screen.findByText('GitHub asks for one more right: workflow');
    fireEvent.click(screen.getByRole('button', { name: 'Add this right on GitHub' }));
    await screen.findByText('WDJB-MJHT');
    expect(callsOf('gh_sign_in_start')[0]?.[1]).toEqual({ right: 'workflow' });
  });

  it('never goes on when the account can not see the repository', async () => {
    wire({ status: SIGNED_IN, proof: { ...PROOF, repo: null } });
    show({ repo: REPO });
    await screen.findByText("robin-hale can't see northwind/payments-api");
    screen.getByRole('button', { name: 'Use another account' });
    expect(onDone).not.toHaveBeenCalled();
  });

  it('takes a token as the quiet way, and never keeps it on the page', async () => {
    const token = ['ghp', 'stand', 'in'].join('_');
    show();
    await screen.findByText('WDJB-MJHT');
    fireEvent.click(screen.getByRole('button', { name: 'Use a token' }));
    expect(callsOf('gh_sign_in_cancel')).toHaveLength(1);
    const frame = screen.getByRole('region', { name: 'Connect GitHub' });
    fireEvent.paste(frame, { clipboardData: { getData: () => token } });
    await screen.findByText('Checked and saved');
    const holders = storySpies.tauriInvoke.mock.calls
      .filter((call) => JSON.stringify(call).includes(token))
      .map(([command]) => command);
    expect(holders).toEqual(['gh_account_proof', 'gh_set_token']);
    expect(document.body.innerHTML).not.toContain(token);
    expect(JSON.stringify(useAppStore.getState())).not.toContain(token);
  });
});
