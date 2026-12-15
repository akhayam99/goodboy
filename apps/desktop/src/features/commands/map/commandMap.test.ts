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
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';

const AGENT_ID = brandId<AgentId>({ value: 'agent-1' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-1' });
const ASKED_AT = brandId<IsoDateTime>({ value: '2026-12-15T10:00:00.000Z' });
const session = aSession({ goal: 'Refund the duplicate payout' });
const SESSION_ID: SessionId = session.id;

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [session], currentSessionId: SESSION_ID });
});

const byId = ({ id }: { readonly id: string }): AnyVoiceCommand => {
  const found = commandMap.find((command) => command.id === id);
  if (found === undefined) {
    throw new Error(`missing ${id}`);
  }
  return found;
};

describe('the seed commands', () => {
  it('classify each source: place read, archive and theme reversible, allow confirm', () => {
    expect(riskOf({ command: byId({ id: 'place.open' }) })).toBe('read');
    expect(riskOf({ command: byId({ id: 'session.archive' }) })).toBe('reversible');
    expect(riskOf({ command: byId({ id: 'theme.set' }) })).toBe('reversible');
    expect(riskOf({ command: byId({ id: 'lead.allow' }) })).toBe('confirm');
  });

  it('give every inverse an id in the map that never needs a confirm', () => {
    const inverses = commandMap.flatMap((command) =>
      typeof command.undo === 'object' ? [command.undo.inverse] : [],
    );

    expect(inverses.length).toBeGreaterThan(0);
    expect(inverses.filter((id) => riskOf({ command: byId({ id }) }) === 'confirm')).toEqual([]);
  });

  it('use unique ids', () => {
    const ids = commandMap.map((command) => command.id);

    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('place.open', () => {
  it('refuses a workspace place with no workspace and says why in plain words', () => {
    store.setState({ currentWorkspaceId: null });

    const blocked = byId({ id: 'place.open' }).pre({
      args: { place: 'board' },
      state: store.getState(),
    });

    expect(blocked).toEqual({ reason: 'Open a workspace first.' });
  });

  it("rejects a place that isn't a page, such as a dock", async () => {
    const kit = voiceTestKit({ store, extra: commandMap });

    await store.getState().startPlan({
      planId: 'o1',
      utterance: 'open the terminal',
      ports: kit.ports,
      steps: [{ commandId: 'place.open', args: { place: 'terminal' } }],
    });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('opens a page and reports the place it touched', async () => {
    const kit = voiceTestKit({ store, extra: commandMap });

    await store.getState().startPlan({
      planId: 'o2',
      utterance: 'open settings',
      ports: kit.ports,
      steps: [{ commandId: 'place.open', args: { place: 'settings' } }],
    });

    expect(store.getState().voicePlan?.steps[0]?.outcome).toEqual({
      isOk: true,
      touched: [{ kind: 'place', id: 'settings' }],
    });
    expect(store.getState().appStudio).not.toBeNull();
  });
});

describe('lead.allow', () => {
  const allowAndContinue = vi.fn(async () => undefined);

  const seedAsk = (): void => {
    store.setState({
      allowAndContinue,
      transcripts: {
        [AGENT_ID]: [
          {
            kind: 'permission_request',
            runId: RUN_ID,
            toolUseId: 'tu-1',
            toolName: 'Bash',
            input: { command: 'pnpm test' },
            at: ASKED_AT,
          },
        ],
      },
      agentTurnState: { [AGENT_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: ASKED_AT } },
      sessionPhaseRuns: { [SESSION_ID]: [anAgent({ id: AGENT_ID, sessionId: SESSION_ID })] },
    });
  };

  beforeEach(() => {
    allowAndContinue.mockClear();
  });

  const allowStep = {
    commandId: 'lead.allow',
    args: { session: SESSION_ID, request: 'tu-1' },
  };

  it('waits for a confirm that names the request, then allows exactly that request', async () => {
    seedAsk();
    const kit = voiceTestKit({ store, extra: commandMap });

    await store.getState().startPlan({
      planId: 'a1',
      utterance: 'allow it',
      ports: kit.ports,
      steps: [allowStep],
    });

    expect(allowAndContinue).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.pending).toEqual({
      kind: 'confirm',
      text: 'Allow Bash',
      verb: 'Allow',
    });

    await store.getState().confirmStep({ planId: 'a1', stepIndex: 0 });

    expect(allowAndContinue).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      toolUseId: 'tu-1',
      toolName: 'Bash',
      input: { command: 'pnpm test' },
      runId: RUN_ID,
    });
  });

  it('fails in plain words when the request was already answered', async () => {
    seedAsk();
    const kit = voiceTestKit({ store, extra: commandMap });
    store.setState({ agentTurnState: {} });

    await store.getState().startPlan({
      planId: 'a2',
      utterance: 'allow it',
      ports: kit.ports,
      steps: [allowStep],
    });

    expect(store.getState().voicePlan?.steps[0]?.reason).toBe('That request was already answered.');
    expect(allowAndContinue).not.toHaveBeenCalled();
  });
});
