vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type ProviderId,
  type WorkspaceId,
} from '@goodboy/types';
import { TEST_NOW, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { ProviderDisplayInfo } from '../../providers/providers';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const nav = vi.hoisted(() => ({
  openInboxStudio: vi.fn(),
  openReportSheet: vi.fn(),
  checkForUpdatesNow: vi.fn(),
  dispatchWindowEvent: vi.fn(),
}));

vi.mock('../../inbox/openInboxStudio', () => ({ openInboxStudio: nav.openInboxStudio }));
vi.mock('../../bug-report/openReportSheet', () => ({ openReportSheet: nav.openReportSheet }));
vi.mock('../../updater/checkForUpdatesNow', () => ({
  checkForUpdatesNow: nav.checkForUpdatesNow,
}));
vi.mock('../../../shared/lib/dispatchWindowEvent', () => ({
  dispatchWindowEvent: nav.dispatchWindowEvent,
}));

const NORTHWIND = aWorkspace({ name: 'Northwind', slug: 'northwind' });
const ACME = aWorkspace({ name: 'Acme', slug: 'acme' });
const CREDENTIAL = brandId<IntegrationCredentialId>({ value: 'cred-nw-linear' });

type RowParams = {
  readonly id: ProviderId;
};

const providerRow = ({ id }: RowParams): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: { models: [] },
  connection: 'connected',
  version: '1.0.0',
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

type BindingParams = {
  readonly workspaceId: WorkspaceId;
};

const linearBinding = ({ workspaceId }: BindingParams) => ({
  id: brandId<IntegrationBindingId>({ value: 'binding-nw-linear' }),
  workspaceId,
  projectId: null,
  credentialId: CREDENTIAL,
  createdAt: TEST_NOW,
  updatedAt: TEST_NOW,
  provider: 'linear' as const,
  config: { workspaceUrlKey: 'northwind', viewerUserId: 'u-1', viewerName: 'Robin Hale' },
});

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: NORTHWIND.id,
    workspaces: [NORTHWIND, ACME],
    providers: [providerRow({ id: 'codex' }), providerRow({ id: 'anthropic' })],
    workspaceIntegrations: { [NORTHWIND.id]: [linearBinding({ workspaceId: NORTHWIND.id })] },
  });
  vi.clearAllMocks();
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

const confirmText = (step: Awaited<ReturnType<typeof runStep>>): string =>
  step?.pending?.kind === 'confirm' ? step.pending.text : '';

describe('provider.check', () => {
  it('checks fresh and tests the account of exactly the named provider', async () => {
    const checkProviderAvailability = vi.fn(async () => undefined);
    const testProviderConnection = vi.fn(
      async (_params: { readonly providerId: ProviderId }) => undefined,
    );
    store.setState({ checkProviderAvailability, testProviderConnection });

    const step = await runStep({
      step: { commandId: 'provider.check', args: { provider: 'codex' } },
    });

    expect(step?.status).toBe('done');
    expect(checkProviderAvailability).toHaveBeenCalledExactlyOnceWith({ isFresh: true });
    expect(testProviderConnection.mock.calls.every(([call]) => call.providerId === 'codex')).toBe(
      true,
    );
  });

  it('fails when the check throws and works on the retry', async () => {
    const checkProviderAvailability = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined);
    store.setState({ checkProviderAvailability, testProviderConnection: vi.fn() });

    const failed = await runStep({
      step: { commandId: 'provider.check', args: { provider: 'codex' } },
    });
    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(failed?.status).toBe('failed');
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(checkProviderAvailability).toHaveBeenCalledTimes(2);
  });

  it('refuses a provider the app does not list', async () => {
    const step = await runStep({
      step: { commandId: 'provider.check', args: { provider: 'gemini' } },
    });

    expect(step?.status).toBe('failed');
  });
});

describe('provider.reauth and provider.disconnect', () => {
  it('shows the sign-out warning, signs in nothing before the yes, then signs in exactly that provider', async () => {
    const connectProvider = vi.fn(async () => undefined);
    store.setState({ connectProvider });

    const step = await runStep({
      step: { commandId: 'provider.reauth', args: { provider: 'codex' } },
    });

    expect(confirmText(step)).toBe('Sign in to Codex again (signs you out of Codex first)');
    expect(connectProvider).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(connectProvider).toHaveBeenCalledExactlyOnceWith({ providerId: 'codex', step: 'login' });
  });

  it('a cancel of the sign in writes nothing', async () => {
    const connectProvider = vi.fn(async () => undefined);
    store.setState({ connectProvider });
    await runStep({ step: { commandId: 'provider.reauth', args: { provider: 'codex' } } });

    await store.getState().cancelPlan({ planId: planId() });

    expect(connectProvider).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('skipped');
  });

  it('shows the card, logs out nothing before the yes, then disconnects exactly that provider', async () => {
    const logoutProvider = vi.fn(async () => undefined);
    store.setState({ logoutProvider });

    const step = await runStep({
      step: { commandId: 'provider.disconnect', args: { provider: 'codex' } },
    });

    expect(confirmText(step)).toBe('Disconnect Codex (signs the CLI out on this machine)');
    expect(logoutProvider).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(logoutProvider).toHaveBeenCalledExactlyOnceWith('codex');
  });

  it('a cancel of the disconnect writes nothing, and a failed one asks again on retry', async () => {
    const logoutProvider = vi
      .fn()
      .mockRejectedValueOnce(new Error('cli busy'))
      .mockResolvedValue(undefined);
    store.setState({ logoutProvider });
    await runStep({ step: { commandId: 'provider.disconnect', args: { provider: 'codex' } } });
    await store.getState().cancelPlan({ planId: planId() });

    expect(logoutProvider).not.toHaveBeenCalled();

    await runStep({ step: { commandId: 'provider.disconnect', args: { provider: 'codex' } } });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(logoutProvider).toHaveBeenCalledTimes(2);
  });

  it('refuses to disconnect a provider that is not connected', async () => {
    store.setState({
      providers: [{ ...providerRow({ id: 'codex' }), connection: 'missing' }],
    });

    const step = await runStep({
      step: { commandId: 'provider.disconnect', args: { provider: 'codex' } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe("Codex isn't connected.");
  });
});

describe('integration commands', () => {
  it('checks the key of the connected tool of this workspace', async () => {
    const checkIntegrationKey = vi.fn(async () => undefined);
    store.setState({ checkIntegrationKey });

    const step = await runStep({
      step: { commandId: 'integration.check', args: { tool: 'linear' } },
    });

    expect(step?.status).toBe('done');
    expect(checkIntegrationKey).toHaveBeenCalledExactlyOnceWith({
      workspaceId: store.getState().currentWorkspaceId,
      credentialId: CREDENTIAL,
    });
  });

  it('refuses a tool that is not connected', async () => {
    const checkIntegrationKey = vi.fn(async () => undefined);
    store.setState({ checkIntegrationKey });

    const step = await runStep({
      step: { commandId: 'integration.check', args: { tool: 'jira' } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe("Jira isn't connected.");
    expect(checkIntegrationKey).not.toHaveBeenCalled();
  });

  it('opens the tasks of the tool in the workspace it saw', async () => {
    const step = await runStep({
      step: { commandId: 'integration.openTasks', args: { tool: 'linear' } },
    });

    expect(step?.status).toBe('done');
    expect(nav.openInboxStudio).toHaveBeenCalledExactlyOnceWith({
      workspaceId: NORTHWIND.id,
      focus: { provider: 'linear' },
    });
  });

  it('shows what leaves, removes nothing before the yes, then disconnects the workspace it saw', async () => {
    const disconnectIntegration = vi.fn(async () => undefined);
    store.setState({ disconnectIntegration });

    const step = await runStep({
      step: { commandId: 'integration.disconnect', args: { tool: 'linear' } },
    });

    expect(confirmText(step)).toBe(
      'Disconnect Linear from Northwind. Removes Linear from this workspace. Your other workspaces keep it.',
    );
    expect(disconnectIntegration).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(disconnectIntegration).toHaveBeenCalledExactlyOnceWith({
      workspaceId: NORTHWIND.id,
      provider: 'linear',
    });
  });

  it('writes nothing when the workspace changed between the card and the yes', async () => {
    const disconnectIntegration = vi.fn(async () => undefined);
    store.setState({ disconnectIntegration });
    await runStep({ step: { commandId: 'integration.disconnect', args: { tool: 'linear' } } });

    store.setState({ currentWorkspaceId: ACME.id });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(disconnectIntegration).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('a cancel disconnects nothing, and GitHub is refused', async () => {
    const disconnectIntegration = vi.fn(async () => undefined);
    store.setState({ disconnectIntegration });
    await runStep({ step: { commandId: 'integration.disconnect', args: { tool: 'linear' } } });
    await store.getState().cancelPlan({ planId: planId() });

    const github = await runStep({
      step: { commandId: 'integration.disconnect', args: { tool: 'github' } },
    });

    expect(disconnectIntegration).not.toHaveBeenCalled();
    expect(github?.status).toBe('failed');
  });

  it('retries a failed disconnect and asks again', async () => {
    const disconnectIntegration = vi
      .fn()
      .mockRejectedValueOnce(new Error('db busy'))
      .mockResolvedValue(undefined);
    store.setState({ disconnectIntegration });
    await runStep({ step: { commandId: 'integration.disconnect', args: { tool: 'linear' } } });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(disconnectIntegration).toHaveBeenCalledTimes(2);
  });
});

describe('menu commands', () => {
  it('opens the new workspace form, the bug report and checks for updates', async () => {
    await runStep({ step: { commandId: 'menu.newWorkspace', args: {} } });

    expect(store.getState().appStudio).toMatchObject({ kind: 'addWorkspace' });

    await runStep({ step: { commandId: 'menu.reportBug', args: {} } });
    await runStep({ step: { commandId: 'menu.checkForUpdates', args: {} } });

    expect(nav.openReportSheet).toHaveBeenCalledTimes(1);
    expect(nav.checkForUpdatesNow).toHaveBeenCalledTimes(1);
  });

  it('reloads only after the yes and nothing after a cancel', async () => {
    const step = await runStep({ step: { commandId: 'menu.reloadApp', args: {} } });

    expect(confirmText(step)).toBe('Reload Goodboy (unsent drafts are lost)');
    expect(nav.dispatchWindowEvent).not.toHaveBeenCalled();

    await store.getState().cancelPlan({ planId: planId() });

    expect(nav.dispatchWindowEvent).not.toHaveBeenCalled();

    await runStep({ step: { commandId: 'menu.reloadApp', args: {} } });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(nav.dispatchWindowEvent).toHaveBeenCalledExactlyOnceWith({ name: 'goodboy:reload-app' });
  });
});
