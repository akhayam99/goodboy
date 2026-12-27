// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type IsoDateTime,
  type WorkspaceId,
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
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { IntegrationDetail } from './index';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'harborline' });
const CREDENTIAL_ID = brandId<IntegrationCredentialId>({ value: 'cred-gitlab' });
const CREATED_AT = brandId<IsoDateTime>({ value: '2026-11-01T09:00:00.000Z' });
const GITLAB: IntegrationBinding = {
  id: brandId<IntegrationBindingId>({ value: 'binding-gitlab' }),
  workspaceId: WORKSPACE_ID,
  projectId: null,
  credentialId: CREDENTIAL_ID,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
  provider: 'gitlab',
  config: { userName: 'Platform Lead', userId: '7', host: 'https://gitlab.northwind.dev' },
};
const GITLAB_PROOF = {
  user: { id: 7, username: 'platform-lead', name: 'Platform Lead' },
  scopes: ['read_api'],
  expiresAt: null,
  projectCount: 1,
  knownProject: null,
  issueCount: 0,
  issues: [],
};
const GITLAB_USER = { id: 7, username: 'platform-lead', name: 'Platform Lead' };

let useAppStore: StoryStore;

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
  await upsertIntegrationCredential(storySqlite(), {
    id: CREDENTIAL_ID,
    provider: 'gitlab',
    label: 'Platform Lead',
    account: 'https://gitlab.northwind.dev',
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  });
  await upsertIntegrationBinding({ db: storySqlite(), binding: GITLAB });
  useAppStore.setState({
    workspaceIntegrations: { [WORKSPACE_ID]: [GITLAB] },
    toolUseCounts: { [WORKSPACE_ID]: { gitlab: { mergeRequests: 4, issues: 2 } } },
  });
});

afterEach(cleanup);

const renderGitlab = () =>
  render(
    <IntegrationDetail
      workspaceId={WORKSPACE_ID}
      workspaceName="Harborline"
      tool="gitlab"
      onUp={() => undefined}
    />,
  );

describe('IntegrationDetail', () => {
  it('shows what the tool does in the workspace with the counts Tasks wrote', async () => {
    stubStoryInvoke({
      integration_credential_has_secret: true,
      gitlab_token_proof: GITLAB_PROOF,
      gitlab_validate_connection: GITLAB_USER,
    });
    renderGitlab();

    const uses = await screen.findByRole('region', { name: 'In Harborline' });
    within(uses).getByRole('button', { name: 'Merge requests, 4' });
    within(uses).getByRole('button', { name: 'Issues in Tasks, 2' });
    await screen.findByText('Works');
    const account = screen.getByRole('region', { name: 'Account' });
    await within(account).findByText('platform-lead');
    within(account).getByText('gitlab.northwind.dev');
  });

  it('keeps Check again busy while the key is checked and checks once', async () => {
    let answer: (hasSecret: boolean) => void = () => undefined;
    const hasSecret = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          answer = resolve;
        }),
    );
    stubStoryInvoke({
      integration_credential_has_secret: hasSecret,
      gitlab_token_proof: GITLAB_PROOF,
      gitlab_validate_connection: GITLAB_USER,
    });
    renderGitlab();

    const again = await screen.findByRole('button', { name: 'Check GitLab again' });
    await waitFor(() => expect(again.getAttribute('aria-busy')).toBe('true'));
    fireEvent.click(again);
    expect(hasSecret).toHaveBeenCalledTimes(1);

    answer(true);
    await waitFor(() => expect(again.getAttribute('aria-busy')).toBeNull());
    fireEvent.click(again);
    await waitFor(() => expect(hasSecret).toHaveBeenCalledTimes(2));
  });

  it('pauses the uses and offers a new key in place when the key is missing', async () => {
    stubStoryInvoke({ integration_credential_has_secret: false });
    renderGitlab();

    const alert = await screen.findByRole('alert');
    within(alert).getByText('The GitLab key is missing.');
    const uses = screen.getByRole('region', { name: 'In Harborline' });
    within(uses).getByRole('button', { name: 'Merge requests, Paused' });
    expect(screen.queryByRole('button', { name: /Disconnect/ })).toBeNull();
  });

  it('turns red and offers a new key when the host refuses the saved one', async () => {
    stubStoryInvoke({
      integration_credential_has_secret: true,
      gitlab_token_proof: GITLAB_PROOF,
      gitlab_validate_connection: () =>
        Promise.reject({ kind: 'http', message: 'http error 401', failureKind: 'bad_credentials' }),
    });
    renderGitlab();

    const alert = await screen.findByRole('alert');
    within(alert).getByText('GitLab no longer accepts this key.');
    within(alert).getByRole('button', { name: 'Renew' });
    screen.getByText('Key refused');
  });

  it('renews in place: the frame says what is wrong, shows the proof and folds', async () => {
    stubStoryInvoke({
      integration_credential_has_secret: false,
      gitlab_token_proof: {
        user: GITLAB_USER,
        scopes: ['api'],
        expiresAt: null,
        projectCount: 14,
        knownProject: null,
        issueCount: 0,
        issues: [],
      },
      integration_binding_replace_secret: null,
    });
    renderGitlab();

    const alert = await screen.findByRole('alert');
    fireEvent.click(within(alert).getByRole('button', { name: 'Renew' }));
    const frame = screen.getByRole('region', { name: 'Connect GitLab' });
    within(frame).getByText("Your GitLab token isn't on this Mac");
    fireEvent.paste(frame, { clipboardData: { getData: () => 'glpat-stand-in' } });

    await screen.findByText('Can open merge requests and reply');
    screen.getByText('Works');
    await waitFor(
      () => expect(screen.queryByRole('region', { name: 'Connect GitLab' })).toBeNull(),
      { timeout: 2500 },
    );
    expect(useAppStore.getState().workspaceIntegrations[WORKSPACE_ID]?.[0]?.id).toBe(GITLAB.id);
  });

  it('shows the setup path of a tool that is not connected', async () => {
    stubStoryInvoke({});
    render(
      <IntegrationDetail
        workspaceId={WORKSPACE_ID}
        workspaceName="Harborline"
        tool="jira"
        onUp={() => undefined}
      />,
    );

    await screen.findByRole('region', { name: 'Connect Jira' });
    screen.getByText('Not set up');
    expect(screen.queryByRole('region', { name: 'In Harborline' })).toBeNull();
  });
});
