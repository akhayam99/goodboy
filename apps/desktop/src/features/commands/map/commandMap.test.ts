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
vi.mock('../../chat/turn', async () =>
  (await import('../../../store/storyHarness')).turnModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { wholeOnPage } from '../../permissions/commandText/wholeOnPage';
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
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { riskOf } from '../riskOf';
import { resolveSpokenArgs } from '../resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../voiceCommand';

const AGENT_ID = brandId<AgentId>({ value: 'agent-1' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-1' });
const ASKED_AT = brandId<IsoDateTime>({ value: '2026-12-15T10:00:00.000Z' });
const session = aSession({ goal: 'Refund the duplicate payout' });
const otherSession = aSession({ goal: 'Retry the webhook in payments-api' });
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

  it('confirm every command whose id names a push, merge, delete, send, allow or spend verb', () => {
    const verbs =
      /\.(push|force\w*|merge\w*|createPullRequest|delete\w*|remove\w*|send\w*|message|answer|allow|raise\w*)$/;
    const risky = commandMap.filter((command) => verbs.test(command.id));

    expect(risky.map((command) => command.id)).toContain('lead.allow');
    expect(
      risky.filter((command) => riskOf({ command }) !== 'confirm').map((command) => command.id),
    ).toEqual([]);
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
      utterance: 'open the terminal',
      ports: kit.ports,
      steps: [{ commandId: 'place.open', args: { place: 'terminal' } }],
    });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('opens a page and reports the place it touched', async () => {
    const kit = voiceTestKit({ store, extra: commandMap });

    await store.getState().startPlan({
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
  const seedAsk = ({ command = 'pnpm test' }: { readonly command?: string } = {}): void => {
    store.setState({
      transcripts: {
        [AGENT_ID]: [
          {
            kind: 'permission_request',
            runId: RUN_ID,
            toolUseId: 'tu-1',
            toolName: 'Bash',
            input: { command },
            at: ASKED_AT,
          },
        ],
      },
      agentTurnState: { [AGENT_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: ASKED_AT } },
      sessionPhaseRuns: { [SESSION_ID]: [anAgent({ id: AGENT_ID, sessionId: SESSION_ID })] },
    });
  };

  beforeEach(() => {
    storySpies.turnSpawn.mockClear();
    storySpies.runTurn.mockImplementation(async function* () {
      yield* [];
    });
    stubStoryInvoke({
      scratch_dir_prepare: () => '/scratch/session-folder',
      check_provider_budget: () => ({
        remainingUsd: 100,
        pct: 1,
        exceeded: false,
        overThreshold: false,
      }),
      permission_rule_list: () => [],
      permission_audit_insert: () => null,
      permission_audit_retry_enqueue: () => null,
    });
  });

  const allowStep = {
    commandId: 'lead.allow',
    args: { session: SESSION_ID },
  };

  it('waits for a confirm that names the request, then allows exactly that request', async () => {
    seedAsk();
    const kit = voiceTestKit({ store, extra: commandMap });

    const planA1 = await store.getState().startPlan({
      utterance: 'allow it',
      ports: kit.ports,
      steps: [allowStep],
    });

    expect(storySpies.turnSpawn).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.pending).toEqual({
      kind: 'confirm',
      text: 'Allow Bash `pnpm test` for agent 1 in Refund the duplicate payout',
      verb: 'Allow',
    });

    await store.getState().confirmStep({ planId: planA1, stepIndex: 0 });

    expect(storySpies.turnSpawn).toHaveBeenCalledTimes(1);
    expect(store.getState().voicePlan?.steps[0]?.reason).toBeNull();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('never allows a long command that is not whole on the page, and says to look at it', async () => {
    const command = `pnpm replay ${'--day 2026-11-01 '.repeat(20)}`;
    seedAsk({ command });
    const kit = voiceTestKit({ store, extra: commandMap });
    const start = () =>
      store.getState().startPlan({ utterance: 'allow it', ports: kit.ports, steps: [allowStep] });

    await start();
    expect(store.getState().voicePlan?.steps[0]?.reason).toBe(
      'That request is too long to say. Open it, look at all of it, then say allow.',
    );
    expect(store.getState().voicePlan?.steps[0]?.pending ?? null).toBeNull();

    const leave = wholeOnPage.tell({ id: 'tu-1', text: command });
    const planId = await start();
    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
    expect(storySpies.turnSpawn).not.toHaveBeenCalled();
    leave();
    await store.getState().confirmStep({ planId, stepIndex: 0 });
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(storySpies.turnSpawn).not.toHaveBeenCalled();
  });

  it('a cancel allows nothing and keeps the request waiting', async () => {
    seedAsk();
    const kit = voiceTestKit({ store, extra: commandMap });
    const planId = await store.getState().startPlan({
      utterance: 'allow it',
      ports: kit.ports,
      steps: [allowStep],
    });

    await store.getState().cancelPlan({ planId });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('skipped');
    expect(storySpies.turnSpawn).not.toHaveBeenCalled();
    expect(store.getState().agentTurnState[AGENT_ID]?.kind).toBe('blocked');
  });

  it('shows the agent name on the card when the agent is known', async () => {
    seedAsk();
    store.setState({
      sessionPhaseRuns: {
        [SESSION_ID]: [anAgent({ id: AGENT_ID, sessionId: SESSION_ID, name: 'reviewer' })],
      },
    });
    const kit = voiceTestKit({ store, extra: commandMap });

    await store.getState().startPlan({
      utterance: 'allow it',
      ports: kit.ports,
      steps: [allowStep],
    });

    expect(store.getState().voicePlan?.steps[0]?.pending).toMatchObject({
      text: 'Allow Bash `pnpm test` for reviewer in Refund the duplicate payout',
    });
  });

  it('never sees a request of an agent of another session', async () => {
    seedAsk();
    store.setState({
      sessions: [session, otherSession],
      sessionPhaseRuns: {
        [otherSession.id]: [
          anAgent({ id: AGENT_ID, sessionId: otherSession.id, name: 'reviewer' }),
        ],
      },
    });
    const kit = voiceTestKit({ store, extra: commandMap });

    await store.getState().startPlan({
      utterance: 'allow it',
      ports: kit.ports,
      steps: [allowStep],
    });

    expect(store.getState().voicePlan?.steps[0]?.reason).toBe('There is no request here.');
    expect(storySpies.turnSpawn).not.toHaveBeenCalled();
  });

  it('lead-14 asks which request when two are open, with the tool and the command', async () => {
    seedAsk();
    const second = {
      kind: 'permission_request' as const,
      runId: RUN_ID,
      toolUseId: 'tu-2',
      toolName: 'Bash',
      input: { command: 'pnpm lint' },
      at: ASKED_AT,
    };
    store.setState((state) => ({
      transcripts: { [AGENT_ID]: [...(state.transcripts[AGENT_ID] ?? []), second] },
    }));
    const kit = voiceTestKit({ store, extra: commandMap });

    await store
      .getState()
      .startPlan({ utterance: 'allow it', ports: kit.ports, steps: [allowStep] });
    const pending = store.getState().voicePlan?.steps[0]?.pending;

    expect(pending?.kind).toBe('clarify');
    expect(pending?.kind === 'clarify' ? pending.candidates.map((c) => c.label) : []).toEqual([
      'Bash `pnpm test`',
      'Bash `pnpm lint`',
    ]);
    expect(pending?.kind === 'clarify' ? pending.candidates[1]?.value : null).toBe('tu-2');
    expect(storySpies.turnSpawn).not.toHaveBeenCalled();
  });

  it('ranks the open requests by what was said', async () => {
    seedAsk();
    store.setState((state) => ({
      transcripts: {
        [AGENT_ID]: [
          ...(state.transcripts[AGENT_ID] ?? []),
          {
            kind: 'permission_request' as const,
            runId: RUN_ID,
            toolUseId: 'tu-2',
            toolName: 'Bash',
            input: { command: 'pnpm lint' },
            at: ASKED_AT,
          },
        ],
      },
    }));
    const kit = voiceTestKit({ store, extra: commandMap });

    await store.getState().startPlan({
      utterance: 'allow the lint',
      ports: { ...kit.ports, resolveArgs: resolveSpokenArgs },
      steps: [
        {
          commandId: 'lead.allow',
          args: { session: { spoken: 'current' }, request: { spoken: 'lint' } },
        },
      ],
    });

    expect(store.getState().voicePlan?.steps[0]?.reason).toBeNull();
    expect(store.getState().voicePlan?.steps[0]?.resolved).toEqual({
      session: SESSION_ID,
      request: 'tu-2',
    });
  });

  it('fails the confirmed step when the request was answered elsewhere after the card', async () => {
    seedAsk();
    const kit = voiceTestKit({ store, extra: commandMap });
    const planId = await store.getState().startPlan({
      utterance: 'allow it',
      ports: kit.ports,
      steps: [allowStep],
    });
    store.setState({ agentTurnState: {} });

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(store.getState().voicePlan?.steps[0]?.reason).toBe('That request was already answered.');
    expect(storySpies.turnSpawn).not.toHaveBeenCalled();
  });

  it('fails in plain words when the request was already answered', async () => {
    seedAsk();
    const kit = voiceTestKit({ store, extra: commandMap });
    store.setState({ agentTurnState: {} });

    await store.getState().startPlan({
      utterance: 'allow it',
      ports: kit.ports,
      steps: [allowStep],
    });

    expect(store.getState().voicePlan?.steps[0]?.reason).toBe('There is no request here.');
    expect(storySpies.turnSpawn).not.toHaveBeenCalled();
  });
});
