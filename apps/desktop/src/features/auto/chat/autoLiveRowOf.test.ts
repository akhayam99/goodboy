// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnState } from '@goodboy/types';
import type { AutoPhase } from '@goodboy/db';
import type { TranscriptItem } from '../../chat/utils/transcript-items';
import { aDelegation, aView } from '../testing/autoViewFixtures';
import { autoLiveRowOf } from './autoLiveRowOf';

const RUN = brandId<ProviderRunId>({ value: 'run-harborline' });
const START = brandId<IsoDateTime>({ value: '2026-10-13T12:00:00.000Z' });

const RUNNING: TurnState = { kind: 'running', runId: RUN, startedAt: START };

const ENDED_PHASES: ReadonlyArray<AutoPhase> = [
  'answering',
  'done',
  'finished',
  'stopped',
  'stopping',
  'blocked',
];

const AGENT = { status: 'running', stoppedBy: undefined, stoppedAt: undefined } as const;

const toolOf = ({
  toolName,
  input,
}: {
  readonly toolName: string;
  readonly input: unknown;
}): TranscriptItem => ({
  kind: 'tool_call',
  key: 'tool',
  toolUseId: 'tool',
  toolName,
  input,
  output: null,
  isError: false,
  ended: false,
  runId: RUN,
  startedAt: START,
  endedAt: null,
});

describe('autoLiveRowOf', () => {
  it('says what the Lead decides while no tool runs', () => {
    const row = autoLiveRowOf({
      view: aView({ phase: 'deciding' }),
      rootTurn: null,
      rootAgent: AGENT,
      lastItem: undefined,
      project: null,
    });

    expect(row).toMatchObject({ state: 'working', phrase: 'Deciding what to do next' });
  });

  it('says nothing beside the request of an agent the Lead waits for', () => {
    const at = { rootTurn: null, rootAgent: AGENT, lastItem: undefined, project: null };
    const settled = aDelegation({
      key: 'notify',
      role: 'implementer',
      state: 'settled',
      outcome: 'blocked',
    });
    const view = aView({ phase: 'waiting', delegations: [settled] });

    expect(autoLiveRowOf({ ...at, view, isRunAsking: true })).toBeNull();
    expect(autoLiveRowOf({ ...at, view, isRunAsking: false })).not.toBeNull();
  });

  it('says it from the click, before the Lead has the prompt', () => {
    const at = { rootTurn: null, rootAgent: AGENT, lastItem: undefined, project: null };
    const view = aView({ phase: 'answering' });

    expect(autoLiveRowOf({ ...at, view })).toBeNull();
    expect(autoLiveRowOf({ ...at, view, isPromptTaken: true })).toEqual({
      state: 'working',
      phrase: 'Deciding what to do next',
    });
  });

  it('says Thinking while the Lead turn runs with no tool', () => {
    const row = autoLiveRowOf({
      view: aView({ phase: 'deciding' }),
      rootTurn: RUNNING,
      rootAgent: AGENT,
      lastItem: undefined,
      project: null,
    });

    expect(row).toMatchObject({ state: 'working', phrase: 'Thinking' });
  });

  it('names the tool the Lead runs, and the file it reads', () => {
    const running = autoLiveRowOf({
      view: aView({ phase: 'deciding' }),
      rootTurn: RUNNING,
      rootAgent: AGENT,
      lastItem: toolOf({ toolName: 'Bash', input: { command: 'pnpm test' } }),
      project: null,
    });
    const reading = autoLiveRowOf({
      view: aView({ phase: 'deciding' }),
      rootTurn: RUNNING,
      rootAgent: AGENT,
      lastItem: toolOf({ toolName: 'Read', input: { file_path: 'src/ledger/checkout.ts' } }),
      project: null,
    });

    expect(running?.phrase).toBe('Running pnpm test');
    expect(reading?.phrase).toBe('Reading checkout.ts');
  });

  it('is gone while agents work, because their rows are the live part', () => {
    const view = aView({
      phase: 'waiting',
      delegations: [
        aDelegation({ key: 'impl', role: 'implementer', state: 'running' }),
        aDelegation({ key: 'review', role: 'reviewer', state: 'running' }),
      ],
    });

    expect(
      autoLiveRowOf({
        view,
        rootTurn: null,
        rootAgent: AGENT,
        lastItem: undefined,
        project: null,
      }),
    ).toBeNull();
  });

  it('stays while the only agent at work has its row above your last message', () => {
    const working = aDelegation({ key: 'impl', role: 'implementer', state: 'running' });
    const view = {
      ...aView({ phase: 'waiting', delegations: [{ ...working, createdAt: 1_000 }] }),
      askTimes: [500, 2_000],
    };

    expect(
      autoLiveRowOf({
        view,
        rootTurn: null,
        rootAgent: AGENT,
        lastItem: undefined,
        project: null,
      }),
    ).toEqual({ state: 'waiting', phrase: 'Waiting for Implementer' });
  });

  it('comes back over the rows when the Lead itself works', () => {
    const view = aView({
      phase: 'waiting',
      delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
    });

    expect(
      autoLiveRowOf({
        view,
        rootTurn: RUNNING,
        rootAgent: AGENT,
        lastItem: undefined,
        project: null,
      }),
    ).toEqual({ state: 'working', phrase: 'Thinking' });
  });

  it('says the agents start while the Lead delegates and the merge reads the results', () => {
    const delegating = autoLiveRowOf({
      view: aView({ phase: 'delegating' }),
      rootTurn: null,
      rootAgent: AGENT,
      lastItem: undefined,
      project: null,
    });
    const merging = autoLiveRowOf({
      view: aView({ phase: 'merging' }),
      rootTurn: null,
      rootAgent: AGENT,
      lastItem: undefined,
      project: null,
    });

    expect(delegating?.phrase).toBe('Starting agents');
    expect(merging?.phrase).toBe('The Lead is reading the results');
  });

  it('is gone once the phase ends, stops or needs you', () => {
    for (const phase of ENDED_PHASES) {
      const row = autoLiveRowOf({
        view: aView({ phase }),
        rootTurn: null,
        rootAgent: AGENT,
        lastItem: undefined,
        project: null,
      });
      expect(row, phase).toBeNull();
    }
  });

  it('is gone at the limit, where the dock asks to raise it', () => {
    const atLimit = autoLiveRowOf({
      view: aView({
        phase: 'waiting',
        spentUsd: 10,
        capUsd: 10,
        delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
      }),
      rootTurn: null,
      rootAgent: AGENT,
      lastItem: undefined,
      project: null,
    });

    expect(atLimit).toBeNull();
  });
});
