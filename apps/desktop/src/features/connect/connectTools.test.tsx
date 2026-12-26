// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  brandId,
  type IntegrationCredential,
  type IntegrationCredentialId,
  type IsoDateTime,
  type WorkspaceId,
  type WorkspaceIntegrationProvider,
} from '@goodboy/types';
import { insertWorkspace, upsertIntegrationCredential } from '@goodboy/db';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { integrationLabel } from '../../shared/utils/integrationLabel';
import type { ConnectNeed } from './connectNeed';
import { ConnectTool } from './ConnectTool';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'harborline' });
const KEY = 'stand-in-key';
const AT = brandId<IsoDateTime>({ value: '2026-11-01T09:00:00.000Z' });

const VIEWER = {
  id: 'u1',
  name: 'Robin Hale',
  email: 'robin@harborline.dev',
  organization: { urlKey: 'harborline', name: 'Harborline' },
};
const JIRA_USER = {
  accountId: 'a1',
  displayName: 'Robin Hale',
  emailAddress: null,
  avatarUrls: null,
  active: true,
};
const JIRA_PROJECTS = [
  { id: '1', key: 'HBL', name: 'Harborline' },
  { id: '2', key: 'PAY', name: 'Payments' },
];
const BITBUCKET = {
  connection: {
    user: {
      uuid: 'u',
      accountId: 'a1',
      nickname: 'robin',
      displayName: 'Robin Hale',
      avatarUrl: null,
    },
    workspace: { uuid: 'w', slug: 'harborline', name: 'Harborline', webUrl: null },
  },
  repoCount: 12,
  canReadRepos: true,
};
const SLACK = {
  connection: { teamId: 'T1', teamName: 'Harborline', userId: 'U1', userName: 'robin' },
  scopes: ['channels:read', 'channels:history', 'users:read'],
};

type ShowParams = {
  readonly tool: WorkspaceIntegrationProvider;
  readonly need?: ConnectNeed;
};

type PasteParams = {
  readonly tool: WorkspaceIntegrationProvider;
  readonly text?: string;
};

let useAppStore: StoryStore;

const show = ({ tool, need = 'read' }: ShowParams): void => {
  render(
    <ConnectTool
      workspaceId={WORKSPACE_ID}
      tool={tool}
      need={need}
      onDone={() => undefined}
      onClose={() => undefined}
    />,
  );
};

const paste = ({ tool, text = KEY }: PasteParams): void => {
  fireEvent.paste(
    screen.getByRole('region', { name: `Connect ${integrationLabel({ provider: tool })}` }),
    { clipboardData: { getData: () => text } },
  );
};

const press = (): void => {
  fireEvent.click(screen.getByRole('button', { name: /^Check with / }));
};

const callsOf = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

const configOf = () =>
  useAppStore.getState().workspaceIntegrations[WORKSPACE_ID]?.[0]?.config ?? null;

const holders = (): ReadonlyArray<unknown> => [
  ...new Set(
    storySpies.tauriInvoke.mock.calls
      .filter((call) => JSON.stringify(call).includes(KEY))
      .map(([command]) => command),
  ),
];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await insertWorkspace({
    db: storySqlite(),
    workspace: aWorkspace({ id: WORKSPACE_ID, name: 'Harborline' }),
  });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('the tools on the connect frame', () => {
  it('Linear shows your issues, and says that it can not see the right to write', async () => {
    stubStoryInvoke({
      linear_key_proof: {
        viewer: VIEWER,
        issues: [{ identifier: 'HBL-412', title: 'Retried webhooks post a second credit' }],
      },
      linear_connect: null,
    });
    show({ tool: 'linear' });
    screen.getByText('Name it Goodboy, tick Read.');
    paste({ tool: 'linear' });

    await screen.findByText('Checked and saved');
    screen.getByText('HBL-412');
    screen.getByText("Linear doesn't say if this key can write");
    expect(configOf()).toMatchObject({ workspaceUrlKey: 'harborline', viewerUserId: 'u1' });
    expect(holders()).toEqual(['linear_key_proof', 'linear_connect']);
  });

  it('Jira waits for the site and the email, then asks for the project', async () => {
    stubStoryInvoke({
      jira_validate_connection: JIRA_USER,
      jira_list_projects: JIRA_PROJECTS,
      jira_connect: null,
    });
    show({ tool: 'jira' });
    paste({ tool: 'jira' });
    await screen.findByLabelText('Site');
    expect(callsOf('jira_validate_connection')).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'robin@harborline.dev' },
    });
    vi.useFakeTimers();
    fireEvent.change(screen.getByLabelText('Site'), { target: { value: 'harborline.exam' } });
    await act(() => vi.advanceTimersByTimeAsync(5000));
    vi.useRealTimers();
    expect(callsOf('jira_validate_connection')).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('Site'), { target: { value: 'harborline.example' } });
    press();

    await screen.findByText('Which project?', undefined, { timeout: 2500 });
    expect(callsOf('jira_connect')).toHaveLength(0);
    fireEvent.click(screen.getByRole('combobox', { name: 'Jira project' }));
    fireEvent.click(await screen.findByRole('option', { name: /Payments/ }));

    await screen.findByText('Checked and saved');
    expect(configOf()).toMatchObject({
      siteUrl: 'https://harborline.example',
      email: 'robin@harborline.dev',
      projectKey: 'PAY',
    });
  });

  it('Jira says that the account sees no project, before any list', async () => {
    stubStoryInvoke({ jira_validate_connection: JIRA_USER, jira_list_projects: [] });
    show({ tool: 'jira' });
    paste({ tool: 'jira' });
    fireEvent.change(await screen.findByLabelText('Site'), {
      target: { value: 'harborline.example' },
    });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'robin@harborline.dev' } });
    press();

    await screen.findByText('Robin Hale sees no project in Jira', undefined, { timeout: 2500 });
    expect(screen.queryByRole('combobox')).toBeNull();
    stubStoryInvoke({
      jira_validate_connection: JIRA_USER,
      jira_list_projects: JIRA_PROJECTS,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await screen.findByText('Which project?');
  });

  it('Bitbucket needs the workspace and no email, and finds it in the repository', async () => {
    stubStoryInvoke({ bitbucket_token_proof: BITBUCKET, bitbucket_connect: null });
    show({ tool: 'bitbucket' });
    screen.getByText('read:repository:bitbucket');
    expect(screen.queryByLabelText('Email')).toBeNull();
    paste({ tool: 'bitbucket' });
    fireEvent.change(await screen.findByLabelText('Workspace'), {
      target: { value: 'https://bitbucket.org/harborline/payments-api' },
    });
    press();

    await screen.findByText('12 repositories', undefined, { timeout: 2500 });
    expect(callsOf('bitbucket_token_proof')[0]?.[1]).toMatchObject({
      workspaceSlug: 'harborline',
      email: '',
    });
  });

  it('Bitbucket keeps the email of a saved account, in the check and in the save', async () => {
    const saved: IntegrationCredential = {
      id: brandId<IntegrationCredentialId>({ value: 'cred-bitbucket' }),
      provider: 'bitbucket',
      label: 'Robin Hale',
      account: 'robin@harborline.dev',
      createdAt: AT,
      updatedAt: AT,
    };
    await upsertIntegrationCredential(storySqlite(), saved);
    useAppStore.setState({ integrationCredentials: [saved] });
    stubStoryInvoke({ bitbucket_token_proof: BITBUCKET });
    show({ tool: 'bitbucket' });
    fireEvent.click(screen.getByRole('button', { name: 'Use Robin Hale' }));
    fireEvent.change(await screen.findByLabelText('Workspace'), {
      target: { value: 'harborline' },
    });
    press();

    await screen.findByText('Checked and saved', undefined, { timeout: 2500 });
    expect(callsOf('bitbucket_token_proof')[0]?.[1]).toMatchObject({
      credentialId: saved.id,
      email: 'robin@harborline.dev',
      apiToken: null,
    });
    expect(configOf()).toMatchObject({ email: 'robin@harborline.dev' });
  });

  it('Bitbucket names the right that is missing and saves nothing', async () => {
    stubStoryInvoke({
      bitbucket_token_proof: { ...BITBUCKET, repoCount: null, canReadRepos: false },
    });
    show({ tool: 'bitbucket' });
    paste({ tool: 'bitbucket' });
    fireEvent.change(await screen.findByLabelText('Workspace'), {
      target: { value: 'harborline' },
    });
    press();

    await screen.findByText("This token can't read from Bitbucket", undefined, { timeout: 2500 });
    expect(callsOf('bitbucket_connect')).toHaveLength(0);
  });

  it('Sentry connects by itself when there is one project, and never writes', async () => {
    stubStoryInvoke({
      sentry_list_organizations: [{ slug: 'harborline', name: 'Harborline' }],
      sentry_list_projects: [
        { id: '1', slug: 'payments-api', name: 'payments-api', platform: null },
      ],
      sentry_connect: null,
    });
    show({ tool: 'sentry' });
    paste({ tool: 'sentry' });

    await screen.findByText('Checked and saved');
    screen.getByText('Never changes Sentry');
    expect(configOf()).toMatchObject({ org: 'harborline', project: 'payments-api' });
  });

  it('Sentry says that the token sees no project, before any list', async () => {
    stubStoryInvoke({
      sentry_list_organizations: [{ slug: 'harborline', name: 'Harborline' }],
      sentry_list_projects: [],
    });
    show({ tool: 'sentry' });
    paste({ tool: 'sentry' });

    await screen.findByText('Harborline sees no project in Sentry');
    expect(screen.queryByRole('combobox')).toBeNull();
    screen.getByRole('button', { name: 'Check again' });
  });

  it('Sentry says that a token of an organization can not do this, and keeps it here', async () => {
    stubStoryInvoke({});
    show({ tool: 'sentry' });
    paste({ tool: 'sentry', text: 'sntrys_stand_in' });

    await screen.findByText('This token belongs to an organization');
    expect(callsOf('sentry_list_organizations')).toHaveLength(0);
  });

  it('Slack asks for three rights to read, and names the one that is missing to reply', async () => {
    stubStoryInvoke({ slack_token_proof: SLACK, slack_connect: null, open_url: null });
    show({ tool: 'slack', need: 'write' });
    fireEvent.click(screen.getByRole('button', { name: 'Open Slack' }));
    await waitFor(() => expect(callsOf('open_url')).toHaveLength(1));
    expect(decodeURIComponent(JSON.stringify(callsOf('open_url')[0]))).toContain('chat:write');
    paste({ tool: 'slack' });

    await screen.findByText("This token can read, but it can't reply");
    fireEvent.click(screen.getByRole('button', { name: 'Keep it for reading' }));
    await screen.findByText('Checked and saved');
    screen.getByText("Can't reply yet");
    expect(configOf()).toMatchObject({ teamId: 'T1', agentPolicy: { reply: 'ask' } });
  });
});
