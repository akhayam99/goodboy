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
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredential,
  type IntegrationCredentialId,
  type IsoDateTime,
  type WorkspaceId,
  type WorkspaceIntegrationProvider,
} from '@goodboy/types';
import {
  insertWorkspace,
  upsertIntegrationBinding,
  upsertIntegrationCredential,
} from '@goodboy/db';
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
import { ConnectTool } from './ConnectTool';

const HARBORLINE = brandId<WorkspaceId>({ value: 'harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'northwind' });
const AT = brandId<IsoDateTime>({ value: '2026-11-01T09:00:00.000Z' });
const KEY = 'stand-in-key-0001';

const CHECKS = {
  gitlab: 'gitlab_token_proof',
  jira: 'jira_validate_connection',
  bitbucket: 'bitbucket_token_proof',
  linear: 'linear_key_proof',
} as const;

type Tool = keyof typeof CHECKS;

type ToolParams = {
  readonly tool: Tool;
};

type TextParams = ToolParams & {
  readonly text: string;
};

type AccountParams = {
  readonly provider: WorkspaceIntegrationProvider;
  readonly account: string;
};

type LabelParams = {
  readonly label: string;
  readonly value: string;
};

let useAppStore: StoryStore;

const sentTo = ({ tool }: ToolParams): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => name === CHECKS[tool])
    .map(([, args]) => args);

const refuse = () => Promise.reject({ kind: 'http', message: 'no', failureKind: 'network' });

const show = ({ tool }: ToolParams) =>
  render(
    <ConnectTool
      workspaceId={HARBORLINE}
      tool={tool}
      need="read"
      onDone={() => undefined}
      onClose={() => undefined}
    />,
  );

const paste = ({ tool, text }: TextParams): void => {
  fireEvent.paste(
    screen.getByRole('region', { name: `Connect ${integrationLabel({ provider: tool })}` }),
    { clipboardData: { getData: () => text } },
  );
};

const type = ({ label, value }: LabelParams): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const afterAMinute = async (write: () => void): Promise<void> => {
  vi.useFakeTimers();
  write();
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  vi.useRealTimers();
};

const leaveTheApp = ({ label }: Pick<LabelParams, 'label'>): void => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(false);
  fireEvent.blur(screen.getByLabelText(label));
  fireEvent.blur(window);
  fireEvent.focus(window);
};

const accountOf = ({ provider, account }: AccountParams): IntegrationCredential => ({
  id: brandId<IntegrationCredentialId>({ value: 'cred-dana' }),
  provider,
  label: 'Dana Reed',
  account,
  createdAt: AT,
  updatedAt: AT,
});

const placeOf = ({ credentialId }: Pick<IntegrationBinding, 'credentialId'>) => ({
  id: brandId<IntegrationBindingId>({ value: `binding-${credentialId}` }),
  projectId: null,
  credentialId,
  createdAt: AT,
  updatedAt: AT,
});

const HELD_JIRA: IntegrationBinding = {
  ...placeOf({ credentialId: brandId<IntegrationCredentialId>({ value: 'cred-robin' }) }),
  workspaceId: HARBORLINE,
  provider: 'jira',
  config: {
    siteUrl: 'https://jira.harborline.example',
    email: 'robin@harborline.dev',
    projectKey: 'HBL',
    accountId: 'a1',
    displayName: 'Robin Hale',
  },
};

const know = async (saved: IntegrationCredential): Promise<void> => {
  await upsertIntegrationCredential(storySqlite(), saved);
  useAppStore.setState({ integrationCredentials: [saved] });
};

const useDana = async (): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name: 'Use Dana Reed' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Use Dana Reed' })).toBeNull());
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await insertWorkspace({
    db: storySqlite(),
    workspace: aWorkspace({ id: HARBORLINE, name: 'Harborline' }),
  });
  await insertWorkspace({
    db: storySqlite(),
    workspace: aWorkspace({ id: NORTHWIND, name: 'Northwind', slug: 'northwind' }),
  });
  stubStoryInvoke({
    gitlab_token_proof: refuse,
    jira_validate_connection: refuse,
    bitbucket_token_proof: refuse,
    linear_key_proof: refuse,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  cleanup();
});

describe('a key leaves this Mac only after a press', () => {
  it('sends nothing to half the address of a GitLab server when the app loses the focus', async () => {
    show({ tool: 'gitlab' });
    fireEvent.click(screen.getByRole('button', { name: 'My own server' }));
    paste({ tool: 'gitlab', text: KEY });
    await afterAMinute(() => {
      type({ label: 'Address of your server', value: 'gitlab.northwind.co' });
      leaveTheApp({ label: 'Address of your server' });
    });
    expect(sentTo({ tool: 'gitlab' })).toEqual([]);

    type({ label: 'Address of your server', value: 'gitlab.northwind.com' });
    fireEvent.click(screen.getByRole('button', { name: 'Check with gitlab.northwind.com' }));
    await waitFor(() =>
      expect(sentTo({ tool: 'gitlab' })).toMatchObject([{ host: 'https://gitlab.northwind.com' }]),
    );
  });

  it('sends nothing to half a Jira site, whatever field the person leaves', async () => {
    show({ tool: 'jira' });
    paste({ tool: 'jira', text: KEY });
    await afterAMinute(() => {
      type({ label: 'Email', value: 'robin@harborline.dev' });
      type({ label: 'Site', value: 'harborline.atlassian.ne' });
      leaveTheApp({ label: 'Site' });
      leaveTheApp({ label: 'Email' });
    });
    expect(sentTo({ tool: 'jira' })).toEqual([]);

    type({ label: 'Site', value: 'harborline.atlassian.net' });
    fireEvent.keyDown(screen.getByLabelText('Site'), { key: 'Enter' });
    await waitFor(() =>
      expect(sentTo({ tool: 'jira' })).toMatchObject([
        { siteUrl: 'https://harborline.atlassian.net' },
      ]),
    );
  });

  it('waits for a press after an address that did not answer is corrected', async () => {
    show({ tool: 'jira' });
    paste({ tool: 'jira', text: KEY });
    type({ label: 'Email', value: 'robin@harborline.dev' });
    type({ label: 'Site', value: 'harborline.example' });
    fireEvent.click(screen.getByRole('button', { name: 'Check with harborline.example' }));
    await screen.findByText("harborline.example didn't answer");
    await afterAMinute(() => {
      type({ label: 'Site', value: 'harborline.examp' });
      type({ label: 'Email', value: 'robin@h' });
    });
    expect(sentTo({ tool: 'jira' })).toHaveLength(1);
  });

  it.each(['linear', 'gitlab'] as const)(
    'sends no half of a key that is typed by hand to %s',
    async (tool) => {
      show({ tool });
      const noun = tool === 'linear' ? 'key' : 'token';
      fireEvent.click(screen.getByRole('button', { name: `I have a ${noun}` }));
      await afterAMinute(() => {
        type({ label: noun, value: 'stand-in' });
      });
      expect(sentTo({ tool })).toEqual([]);

      type({ label: noun, value: KEY });
      fireEvent.keyDown(screen.getByLabelText(noun), { key: 'Enter' });
      await waitFor(() => expect(sentTo({ tool })).toMatchObject([{ token: KEY }]));
    },
  );

  it('does not send a waiting key again once the address changed', async () => {
    stubStoryInvoke({
      jira_validate_connection: () =>
        Promise.reject({
          kind: 'http',
          message: 'slow down',
          failureKind: 'rate_limited',
          retryAfterSeconds: 3,
        }),
    });
    show({ tool: 'jira' });
    paste({ tool: 'jira', text: KEY });
    type({ label: 'Email', value: 'robin@harborline.dev' });
    type({ label: 'Site', value: 'harborline.example' });
    fireEvent.click(screen.getByRole('button', { name: 'Check with harborline.example' }));
    await screen.findByText('Jira asks to wait 3 seconds');
    await afterAMinute(() => {
      type({ label: 'Site', value: 'harborline.exam' });
    });
    expect(sentTo({ tool: 'jira' })).toHaveLength(1);
  });
});

describe('a key saved on this Mac goes to its own address', () => {
  beforeEach(async () => {
    const robin = {
      ...accountOf({ provider: 'jira', account: 'robin@harborline.dev' }),
      id: HELD_JIRA.credentialId,
      label: 'Robin Hale',
    };
    await upsertIntegrationCredential(storySqlite(), robin);
    await upsertIntegrationBinding({ db: storySqlite(), binding: HELD_JIRA });
    useAppStore.setState({ workspaceIntegrations: { [HARBORLINE]: [HELD_JIRA] } });
  });

  it('reads the site and the email where the account is used, never those of the account held now', async () => {
    const dana = accountOf({ provider: 'jira', account: 'https://jira.northwind.example' });
    await know(dana);
    await upsertIntegrationBinding({
      db: storySqlite(),
      binding: {
        ...HELD_JIRA,
        ...placeOf({ credentialId: dana.id }),
        workspaceId: NORTHWIND,
        config: {
          siteUrl: 'https://jira.northwind.example',
          email: 'dana@northwind.dev',
          projectKey: 'NW',
        },
      },
    });
    show({ tool: 'jira' });
    await useDana();

    await waitFor(() =>
      expect(sentTo({ tool: 'jira' })).toMatchObject([
        {
          credentialId: dana.id,
          siteUrl: 'https://jira.northwind.example',
          email: 'dana@northwind.dev',
        },
      ]),
    );
  });

  it('asks for the site when nothing uses the account', async () => {
    await know(accountOf({ provider: 'jira', account: 'dana@northwind.dev' }));
    show({ tool: 'jira' });
    await useDana();
    await afterAMinute(() => undefined);

    expect(sentTo({ tool: 'jira' })).toEqual([]);
    expect(screen.getByLabelText('Site')).toHaveProperty('value', '');
    expect(screen.getByLabelText('Email')).toHaveProperty('value', 'dana@northwind.dev');
  });

  it('keeps the site of an old account out of the email', async () => {
    await know(accountOf({ provider: 'jira', account: 'https://northwind.atlassian.net' }));
    show({ tool: 'jira' });
    await useDana();
    await afterAMinute(() => undefined);

    expect(sentTo({ tool: 'jira' })).toEqual([]);
    expect(screen.getByLabelText('Site')).toHaveProperty(
      'value',
      'https://northwind.atlassian.net',
    );
    expect(screen.getByLabelText('Email')).toHaveProperty('value', '');
  });

  it('finds the email of an old Bitbucket account where it is used', async () => {
    const dana = accountOf({ provider: 'bitbucket', account: 'bitbucket.org/northwind' });
    await know(dana);
    await upsertIntegrationBinding({
      db: storySqlite(),
      binding: {
        ...placeOf({ credentialId: dana.id }),
        workspaceId: NORTHWIND,
        provider: 'bitbucket',
        config: { workspaceSlug: 'northwind', email: 'dana@northwind.dev' },
      },
    });
    show({ tool: 'bitbucket' });
    await useDana();

    await waitFor(() =>
      expect(sentTo({ tool: 'bitbucket' })).toMatchObject([
        { credentialId: dana.id, workspaceSlug: 'northwind', email: 'dana@northwind.dev' },
      ]),
    );
  });
});

describe('the clipboard of somebody else', () => {
  const FOREIGN: ReadonlyArray<readonly [string, string]> = [
    ['sk-ant-stand-in-0001', 'It starts with sk-ant, so it is from Anthropic.'],
    ['sk-stand-in-0001', 'It starts with sk, so it is from an AI provider.'],
    ['ATATT3xStandIn0001', 'It starts with ATATT, so it is from Atlassian.'],
    ['AKIASTANDIN000000001', 'It starts with AKIA, so it is from AWS.'],
    ['AIzaStandIn0001', 'It starts with AIza, so it is from Google.'],
    ['npm_StandIn0001', 'It starts with npm, so it is from npm.'],
    ['eyJhbGci.eyJzdWIi.c3RhbmQ', 'It starts with ey, so it is from a web sign in.'],
  ];

  it.each(FOREIGN)('knows %s before it leaves for GitLab', async (text, words) => {
    show({ tool: 'gitlab' });
    paste({ tool: 'gitlab', text });
    await screen.findByText(words);
    expect(sentTo({ tool: 'gitlab' })).toEqual([]);
  });

  it.each([
    'a line copied from a private note',
    `${KEY}\n${KEY}`,
    '-----BEGIN PRIVATE KEY-----\nc3RhbmQtaW4\n-----END PRIVATE KEY-----',
  ])('refuses text with spaces or line breaks, and does not keep it', async (text) => {
    show({ tool: 'gitlab' });
    paste({ tool: 'gitlab', text });
    await screen.findByText("This isn't a GitLab token");
    screen.getByText('It has spaces or line breaks, so nothing was sent.');
    expect(screen.getByLabelText('token')).toHaveProperty('value', '');
    expect(sentTo({ tool: 'gitlab' })).toEqual([]);
  });

  it('takes an Atlassian token for Jira, and no other', async () => {
    show({ tool: 'jira' });
    paste({ tool: 'jira', text: 'sk-ant-stand-in-0001' });
    await screen.findByText("This isn't a Jira token");
    paste({ tool: 'jira', text: 'ATATT3xStandIn0001' });
    type({ label: 'Email', value: 'robin@harborline.dev' });
    type({ label: 'Site', value: 'harborline.example' });
    fireEvent.click(screen.getByRole('button', { name: 'Check with harborline.example' }));
    await waitFor(() => expect(sentTo({ tool: 'jira' })).toHaveLength(1));
  });

  it('never takes a key for an address', async () => {
    show({ tool: 'gitlab' });
    fireEvent.click(screen.getByRole('button', { name: 'My own server' }));
    type({ label: 'Address of your server', value: 'glpat-stand-in-0001' });
    expect(screen.getByRole('button', { name: 'Open GitLab' }).hasAttribute('disabled')).toBe(true);
  });
});
