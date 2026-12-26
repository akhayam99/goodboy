// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type IsoDateTime,
  type WorkspaceId,
} from '@goodboy/types';
import type { HostFailureKind } from '../../../shared/lib/hostFailure';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import type { IntegrationKeyStatus } from './state';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const AT = brandId<IsoDateTime>({ value: '2026-12-25T10:00:00.000Z' });

type KeyParams = {
  readonly workspaceId: WorkspaceId;
};

const keyOf = ({ workspaceId }: KeyParams): IntegrationCredentialId =>
  brandId<IntegrationCredentialId>({ value: `cred-${workspaceId}` });

const gitlabOf = ({ workspaceId }: KeyParams): IntegrationBinding => ({
  id: brandId<IntegrationBindingId>({ value: `gitlab-${workspaceId}` }),
  workspaceId,
  projectId: null,
  provider: 'gitlab',
  config: {
    userName: 'Platform Lead',
    userId: '7',
    username: 'platform-lead',
    host: `https://${workspaceId}.test`,
    scopes: ['read_api'],
  },
  credentialId: keyOf({ workspaceId }),
  createdAt: AT,
  updatedAt: AT,
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    workspaceIntegrations: {
      [HARBORLINE]: [gitlabOf({ workspaceId: HARBORLINE })],
      [NORTHWIND]: [gitlabOf({ workspaceId: NORTHWIND })],
    },
  });
});

type RefuseParams = {
  readonly failureKind: HostFailureKind;
};

const answerWith = ({ failureKind }: RefuseParams): void =>
  stubStoryInvoke({
    integration_credential_has_secret: true,
    gitlab_validate_connection: () =>
      Promise.reject({ kind: 'http', message: `http error ${failureKind}`, failureKind }),
  });

type SeedParams = {
  readonly status: IntegrationKeyStatus;
};

const seedAnswer = ({ status }: SeedParams): void =>
  useAppStore.setState({
    integrationKeyChecks: { [keyOf({ workspaceId: HARBORLINE })]: { status, checkedAt: 1 } },
  });

const check = (): Promise<void> =>
  useAppStore.getState().checkIntegrationKey({
    workspaceId: HARBORLINE,
    credentialId: keyOf({ workspaceId: HARBORLINE }),
  });

const answerOf = ({ workspaceId }: KeyParams) =>
  useAppStore.getState().integrationKeyChecks[keyOf({ workspaceId })];

describe('checking a saved key with its host', () => {
  it('asks the host with the saved key and never with a typed one', async () => {
    stubStoryInvoke({
      integration_credential_has_secret: true,
      gitlab_validate_connection: { id: 7, username: 'platform-lead', name: 'Platform Lead' },
    });

    await check();

    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('gitlab_validate_connection', {
      credentialId: keyOf({ workspaceId: HARBORLINE }),
      host: 'https://ws-harborline.test',
      token: null,
    });
    expect(answerOf({ workspaceId: HARBORLINE })?.status).toBe('works');
  });

  it('marks a key the host refuses, even when it worked before', async () => {
    seedAnswer({ status: 'works' });
    answerWith({ failureKind: 'bad_credentials' });

    await check();

    expect(answerOf({ workspaceId: HARBORLINE })?.status).toBe('refused');
  });

  it.each(['network', 'timeout', 'rate_limited', 'failed'] as const)(
    'keeps the last answer when the check ends in %s, and says so',
    async (failureKind) => {
      seedAnswer({ status: 'works' });
      answerWith({ failureKind });

      await expect(check()).rejects.toThrow("GitLab didn't answer. This is what it said last.");

      expect(answerOf({ workspaceId: HARBORLINE })).toEqual({
        status: 'works',
        checkedAt: 1,
        failedAt: expect.any(Number),
      });
    },
  );

  it('never calls a key good that no host has answered for', async () => {
    answerWith({ failureKind: 'network' });

    await expect(check()).rejects.toThrow("so its key isn't checked yet");

    expect(answerOf({ workspaceId: HARBORLINE })?.status).toBe('unanswered');
  });

  it('drops an answer that lands after a newer check of the same key', async () => {
    const answers: Array<(reason: unknown) => void> = [];
    stubStoryInvoke({
      integration_credential_has_secret: true,
      gitlab_validate_connection: () =>
        new Promise((_resolve, reject) => {
          answers.push(reject);
        }),
    });
    const older = check();
    await vi.waitFor(() => expect(answers).toHaveLength(1));
    stubStoryInvoke({
      integration_credential_has_secret: true,
      gitlab_validate_connection: { id: 7, username: 'platform-lead', name: 'Platform Lead' },
    });
    await check();

    answers[0]?.({ kind: 'http', message: 'http error 401', failureKind: 'bad_credentials' });
    await older;

    expect(answerOf({ workspaceId: HARBORLINE })?.status).toBe('works');
  });

  it('writes the answer on the key of its own workspace only', async () => {
    answerWith({ failureKind: 'bad_credentials' });

    await check();

    expect(answerOf({ workspaceId: NORTHWIND })).toBeUndefined();
  });
});
