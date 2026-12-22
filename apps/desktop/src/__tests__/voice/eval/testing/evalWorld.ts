import { brandId, type IsoDateTime, type ProviderRunId, type SessionId } from '@goodboy/types';
import type { PlanInputStep } from '../../../../features/commands/plan';
import type { RawArg, RawArgs } from '../../../../features/commands/rawArgs';
import { aSession } from '@goodboy/types/testing';
import type { AppStore } from '../../../../store/store';
import { northwindFixture } from '../../../../store/storyHarness';
import type { EvalStep } from '../voiceEvalTypes';

export const evalFixture = () => {
  const base = northwindFixture();
  const s5 = aSession({
    workspaceId: base.workspace.id,
    goal: 'Draft the payout runbook',
    activeProjectId: base.ledger.id,
  });
  const state: Partial<AppStore> = {
    ...base.state,
    workspaces: [base.workspace],
    sessions: [...(base.state.sessions ?? []), s5],
    sessionBranches: { ...base.state.sessionBranches, [s5.id]: '' },
    sessionExternalTasks: {
      [base.s2.id]: [
        {
          sessionId: base.s2.id,
          provider: 'linear',
          externalId: 'har-42',
          identifier: 'HAR-42',
          url: 'https://linear.app/harborline/issue/HAR-42',
          title: 'Retry webhooks without double credit',
          createdAt: brandId<IsoDateTime>({ value: '2026-12-15T09:00:00.000Z' }),
        },
      ],
    },
    agentTurnState: {
      [base.a2.id]: {
        kind: 'running',
        runId: brandId<ProviderRunId>({ value: 'run-eval' }),
        startedAt: brandId<IsoDateTime>({ value: '2026-12-15T10:00:00.000Z' }),
      },
    },
  };
  return { ...base, s5, state };
};

type Fixture = ReturnType<typeof evalFixture>;

type FixtureParams = {
  readonly fx: Fixture;
};

type RefParams = FixtureParams & {
  readonly ref: string;
};

type StepParams = {
  readonly step: EvalStep;
};

type OnParams = FixtureParams & {
  readonly on: string;
};

export const idOfRef = ({ fx, ref }: RefParams): string | null => {
  const table: { readonly [ref: string]: string } = {
    S1: fx.s1.id,
    S2: fx.s2.id,
    S3: fx.s3.id,
    S4: fx.s4.id,
    S5: fx.s5.id,
    A1: fx.a1.id,
    A2: fx.a2.id,
  };
  return table[ref] ?? null;
};

export const fixtureIdsOf = ({ fx }: FixtureParams): ReadonlySet<string> =>
  new Set<string>([
    fx.s1.id,
    fx.s2.id,
    fx.s3.id,
    fx.s4.id,
    fx.s5.id,
    fx.a1.id,
    fx.a2.id,
    fx.ledger.id,
    fx.payments.id,
    fx.notify.id,
  ]);

export const sessionOfOn = ({ fx, on }: OnParams): SessionId | null => {
  const [place = '', ref] = on.split(':');
  if (place !== 'session') {
    return null;
  }
  const table: { readonly [ref: string]: SessionId } = {
    S1: fx.s1.id,
    S2: fx.s2.id,
    S3: fx.s3.id,
    S4: fx.s4.id,
    S5: fx.s5.id,
  };
  return ref === undefined ? fx.s2.id : (table[ref] ?? null);
};

const rawArgOf = (value: unknown): RawArg | null => {
  if (typeof value === 'string' || typeof value === 'number') {
    return value;
  }
  if (typeof value === 'object' && value !== null && 'spoken' in value) {
    return typeof value.spoken === 'string' ? { spoken: value.spoken } : null;
  }
  return null;
};

export const rawArgsOf = ({ step }: StepParams): RawArgs =>
  Object.fromEntries(
    Object.entries(step.args ?? {}).flatMap(([name, value]) => {
      const raw = rawArgOf(value);
      return raw === null ? [] : [[name, raw]];
    }),
  );

export const inputStepOf = ({ step }: StepParams): PlanInputStep => ({
  commandId: step.cmd,
  args: rawArgsOf({ step }),
});
