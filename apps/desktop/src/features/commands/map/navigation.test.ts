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
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { paymentsApi, seedColumn, sessionOf } from '../../workspace/testing/sessionColumn';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const session = aSession({ goal: 'Retry webhooks without double credit' });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [session],
    currentSessionId: session.id,
  });
});

const runStep = async ({ step }: { readonly step: PlanInputStep }) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({
    utterance: 'test',
    ports: kit.ports,
    steps: [step],
  });
  return store.getState().voicePlan?.steps[0];
};

describe('nav.back and nav.forward', () => {
  it('say there is nothing to go back to on a fresh stack', async () => {
    const step = await runStep({ step: { commandId: 'nav.back', args: {} } });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('There is nothing to go back to.');
  });

  it('step the history back, then forward again', async () => {
    store.getState().navigate({ to: { at: 'board' } });
    store.getState().navigate({ to: { at: 'home' } });

    const back = await runStep({ step: { commandId: 'nav.back', args: {} } });

    expect(back?.status).toBe('done');
    expect(store.getState().currentSessionId).toBeNull();

    const forward = await runStep({ step: { commandId: 'nav.forward', args: {} } });

    expect(forward?.status).toBe('done');
  });
});

describe('settings.open', () => {
  it('opens the named workspace page', async () => {
    const step = await runStep({
      step: { commandId: 'settings.open', args: { section: 'models' } },
    });

    expect(step?.outcome).toEqual({ isOk: true, touched: [{ kind: 'setting', id: 'models' }] });
    expect(store.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'models',
      section: null,
    });
  });

  it('opens the workflows page of the workspace', async () => {
    const step = await runStep({
      step: { commandId: 'settings.open', args: { section: 'workflows' } },
    });

    expect(step?.outcome).toEqual({ isOk: true, touched: [{ kind: 'setting', id: 'workflows' }] });
    expect(store.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'workflows',
      section: null,
    });
  });

  it('opens Limits, the page that holds the limit of a run', async () => {
    const step = await runStep({
      step: { commandId: 'settings.open', args: { section: 'limits' } },
    });

    expect(step?.outcome).toEqual({ isOk: true, touched: [{ kind: 'setting', id: 'limits' }] });
    expect(store.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'rules',
      section: 'limits',
    });
  });

  it('opens an app page without a workspace', async () => {
    store.setState({ currentWorkspaceId: null });

    const step = await runStep({
      step: { commandId: 'settings.open', args: { section: 'appearance' } },
    });

    expect(step?.status).toBe('done');
    expect(store.getState().appStudio).toEqual({
      kind: 'settings',
      focus: { scope: 'app', section: 'general' },
    });
  });

  it("refuses a workspace page when no workspace is open, and a page that doesn't exist", async () => {
    store.setState({ currentWorkspaceId: null });

    const noWorkspace = await runStep({
      step: { commandId: 'settings.open', args: { section: 'models' } },
    });
    const unknown = await runStep({
      step: { commandId: 'settings.open', args: { section: 'nowhere' } },
    });

    expect(noWorkspace?.reason).toBe('Open a workspace first.');
    expect(unknown?.status).toBe('failed');
  });
});

describe('session.lens and session.open', () => {
  it('open the named tab of the named session and nothing else', async () => {
    const navigate = vi.fn();
    store.setState({ navigate });

    const step = await runStep({
      step: { commandId: 'session.lens', args: { session: session.id, lens: 'changes' } },
    });

    expect(step?.outcome).toEqual({ isOk: true, touched: [{ kind: 'session', id: session.id }] });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({
      to: expect.objectContaining({
        at: 'session',
        sessionId: session.id,
        view: expect.objectContaining({ lens: 'files' }),
      }),
    });
  });

  it('says the session has no branch for the review of a branchless session', async () => {
    const navigate = vi.fn();
    store.setState({ navigate, sessionBranches: { [session.id]: '' } });

    const step = await runStep({
      step: { commandId: 'session.lens', args: { session: session.id, lens: 'review' } },
    });

    expect(step?.reason).toBe('This session has no branch yet.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sends review to the comments tab of the branch, as the shortcut does', async () => {
    const navigate = vi.fn();
    store.setState({ navigate });

    const step = await runStep({
      step: { commandId: 'session.lens', args: { session: session.id, lens: 'review' } },
    });

    expect(step?.status).toBe('done');
    expect(navigate).toHaveBeenCalledWith({
      to: expect.objectContaining({
        sessionId: session.id,
        view: expect.objectContaining({
          lens: 'branch',
          target: expect.objectContaining({ tab: 'comments' }),
        }),
      }),
    });
  });

  it('opens all the files for explore and names the tab in words', async () => {
    const navigate = vi.fn();
    store.setState({ navigate });

    const step = await runStep({
      step: { commandId: 'session.lens', args: { session: session.id, lens: 'explore' } },
    });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Open all the files of Retry webhooks without double credit');
    expect(navigate).toHaveBeenCalledWith({
      to: expect.objectContaining({
        sessionId: session.id,
        view: expect.objectContaining({ lens: 'files' }),
      }),
    });
  });

  it('nav-16 opens what is running in that session through the runs pane', async () => {
    const navigate = vi.fn();
    store.setState({ navigate });

    const step = await runStep({
      step: { commandId: 'session.lens', args: { session: session.id, lens: 'running' } },
    });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Open the running work of Retry webhooks without double credit');
    expect(navigate).toHaveBeenCalledWith({
      to: expect.objectContaining({
        sessionId: session.id,
        view: expect.objectContaining({ lens: 'workflows' }),
      }),
    });
  });

  it("refuse a tab that doesn't exist", async () => {
    const navigate = vi.fn();
    store.setState({ navigate });

    const step = await runStep({
      step: { commandId: 'session.lens', args: { session: session.id, lens: 'nonsense' } },
    });

    expect(step?.status).toBe('failed');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('opens the session overview through the registry action', async () => {
    const navigate = vi.fn();
    store.setState({ navigate });

    const step = await runStep({
      step: { commandId: 'session.open', args: { session: session.id } },
    });

    expect(step?.status).toBe('done');
    expect(navigate).toHaveBeenCalledWith({
      to: expect.objectContaining({ at: 'session', sessionId: session.id }),
    });
  });
});

describe('palette.open and search.run', () => {
  it('ask the palette to open, with the query for a search', async () => {
    const details: Array<unknown> = [];
    const listener = (event: Event): void => {
      details.push(event instanceof CustomEvent ? event.detail : null);
    };
    window.addEventListener('goodboy:open-command-palette', listener);

    await runStep({ step: { commandId: 'palette.open', args: {} } });
    await runStep({ step: { commandId: 'search.run', args: { query: ' double credit ' } } });
    const empty = await runStep({ step: { commandId: 'search.run', args: { query: '  ' } } });

    window.removeEventListener('goodboy:open-command-palette', listener);
    expect(details).toEqual([{}, { mode: 'search', query: 'double credit' }]);
    expect(empty?.status).toBe('failed');
  });
});

describe('workspace.open', () => {
  it('switches to exactly the named workspace and refuses the one already open', async () => {
    const acme = aWorkspace({ id: brandId<WorkspaceId>({ value: 'ws-acme' }), name: 'Acme' });
    const openWorkspace = vi.fn(async () => ({ kind: 'opened' as const }));
    store.setState({
      openWorkspace,
      workspaces: [aWorkspace({ id: WORKSPACE, name: 'Northwind' }), acme],
    });

    const step = await runStep({
      step: { commandId: 'workspace.open', args: { workspace: acme.id } },
    });
    const same = await runStep({
      step: { commandId: 'workspace.open', args: { workspace: WORKSPACE } },
    });

    expect(step?.describe).toBe('Switch to Acme');
    expect(openWorkspace).toHaveBeenCalledExactlyOnceWith({
      id: acme.id,
      title: 'Acme',
      onRunning: 'new-window',
    });
    expect(same?.reason).toBe('That workspace is already open.');
  });
});

describe('session.nextNeedsYou', () => {
  const quiet = sessionOf({ goal: 'Quiet one', lastOpenedAt: '2026-10-06T09:00:00.000Z' });
  const waited = sessionOf({ goal: 'Waited long', updatedAt: '2026-10-01T09:00:00.000Z' });

  it('ses-24 opens the session that waits on you, and says so when nothing does', async () => {
    seedColumn({
      store,
      sessions: [quiet],
      currentSessionId: brandId<SessionId>({ value: quiet.id }),
    });
    const nothing = await runStep({ step: { commandId: 'session.nextNeedsYou', args: {} } });

    expect(nothing?.reason).toBe('Nothing needs you now.');

    seedColumn({
      store,
      sessions: [quiet, waited],
      currentSessionId: brandId<SessionId>({ value: quiet.id }),
      questions: [waited],
      mounts: [
        [quiet, paymentsApi],
        [waited, paymentsApi],
      ],
    });
    const navigate = vi.fn();
    store.setState({ navigate });

    const step = await runStep({ step: { commandId: 'session.nextNeedsYou', args: {} } });

    expect(step?.status).toBe('done');
    expect(step?.outcome).toMatchObject({ touched: [{ kind: 'session', id: waited.id }] });
    expect(navigate).toHaveBeenCalledWith({
      to: expect.objectContaining({ sessionId: waited.id }),
    });
  });
});
