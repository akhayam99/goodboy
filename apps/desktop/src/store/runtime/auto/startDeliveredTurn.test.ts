import { describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type ProviderRunId, type SessionId } from '@goodboy/types';
import { startDeliveredTurn } from './startDeliveredTurn';

type WaitParams = {
  readonly acceptTimeoutMs: number;
};

const waitedMs = async ({ acceptTimeoutMs }: WaitParams): Promise<ReadonlyArray<number>> => {
  const sleeps: Array<number> = [];
  const clock = { ms: 0 };
  const outcome = await startDeliveredTurn({
    deps: {
      sendTurn: () => new Promise(() => undefined),
      lookupDeliveryRun: vi.fn(async () => null),
      readRunCostUsd: vi.fn(async () => null),
      sleep: async ({ ms }) => {
        sleeps.push(ms);
        clock.ms += ms;
      },
      nowMs: () => clock.ms,
    },
    input: { sessionId: brandId<SessionId>({ value: 'session-harborline' }), content: 'Go' },
    runId: undefined,
    deliveryId: 'delivery-1',
    acceptTimeoutMs,
    onEnded: vi.fn(),
  });
  expect(outcome).toEqual({
    kind: 'refused',
    message: 'The turn did not start in time.',
    isLeaseDenied: false,
  });
  return sleeps;
};

describe('a started turn that the provider refused', () => {
  it('ends with an error that names the cause', async () => {
    const onEnded = vi.fn();
    const runId = brandId<ProviderRunId>({ value: 'run-northwind' });
    const outcome = await startDeliveredTurn({
      deps: {
        sendTurn: async (input) => {
          input.onSettled?.({
            runId,
            assistantText: '',
            hasFailed: true,
            failureReason: 'model_not_available',
            wasCancelled: false,
            filesTouched: [],
          });
          return { blockedOverBudget: false };
        },
        lookupDeliveryRun: vi.fn(async () => ({ runId, isLive: true })),
        readRunCostUsd: vi.fn(async () => null),
        sleep: async () => undefined,
        nowMs: () => 0,
      },
      input: { sessionId: brandId<SessionId>({ value: 'session-northwind' }), content: 'Go' },
      runId,
      deliveryId: 'delivery-northwind',
      acceptTimeoutMs: 1_000,
      onEnded,
    });

    expect(outcome).toEqual({ kind: 'started', runId });
    await vi.waitFor(() =>
      expect(onEnded).toHaveBeenCalledWith(
        expect.objectContaining({ exit: 'error', failure: 'model_not_available' }),
      ),
    );
  });
});

type CostCase = Readonly<{
  name: string;
  costs: Readonly<Record<string, number>>;
  expected: Readonly<{ costUsd: number | null; atLeastUsd: number | null }>;
}>;

const COST_CASES: ReadonlyArray<CostCase> = [
  {
    name: 'both runs',
    costs: { 'run-first': 0.05, 'run-second': 1 },
    expected: { costUsd: 1.05, atLeastUsd: null },
  },
  {
    name: 'only the second run',
    costs: { 'run-second': 1 },
    expected: { costUsd: null, atLeastUsd: 1 },
  },
  {
    name: 'only the first run',
    costs: { 'run-first': 1.4 },
    expected: { costUsd: null, atLeastUsd: 1.4 },
  },
  { name: 'no run', costs: {}, expected: { costUsd: null, atLeastUsd: null } },
];

describe('the cost of a turn that went on with a second run', () => {
  it.each(COST_CASES)(
    'with a cost known for $name is $expected.costUsd, at least $expected.atLeastUsd',
    async ({ costs, expected }) => {
      const onEnded = vi.fn();
      const first = brandId<ProviderRunId>({ value: 'run-first' });
      await startDeliveredTurn({
        deps: {
          sendTurn: async (input) => {
            input.onSettled?.({
              runId: brandId<ProviderRunId>({ value: 'run-second' }),
              earlierRunIds: [first],
              assistantText: 'Done',
              hasFailed: false,
              wasCancelled: false,
              filesTouched: [],
            });
            return { blockedOverBudget: false };
          },
          lookupDeliveryRun: vi.fn(async () => ({ runId: first, isLive: true })),
          readRunCostUsd: vi.fn(async ({ runId }) => costs[runId] ?? null),
          sleep: async () => undefined,
          nowMs: () => 0,
        },
        input: { sessionId: brandId<SessionId>({ value: 'session-northwind' }), content: 'Go' },
        runId: first,
        deliveryId: 'delivery-northwind',
        acceptTimeoutMs: 1_000,
        onEnded,
      });

      await vi.waitFor(() =>
        expect(onEnded).toHaveBeenCalledWith(expect.objectContaining(expected)),
      );
    },
  );
});

describe('how often the registry is asked whether a turn started', () => {
  it('asks quickly at first, so a normal start is seen at once', async () => {
    const sleeps = await waitedMs({ acceptTimeoutMs: 2_000 });
    expect(sleeps.slice(0, 40).every((ms) => ms === 50)).toBe(true);
  });

  it('slows down after two seconds, so a long wait for the writer is cheap', async () => {
    const sleeps = await waitedMs({ acceptTimeoutMs: 20_000 });
    expect(sleeps.slice(40).every((ms) => ms === 500)).toBe(true);
  });

  it('keeps the number of asks small over a long wait and exact over a short one', async () => {
    expect((await waitedMs({ acceptTimeoutMs: 1_000 })).length).toBe(20);
    expect((await waitedMs({ acceptTimeoutMs: 2_000 })).length).toBe(40);
    expect((await waitedMs({ acceptTimeoutMs: 20_000 })).length).toBe(76);
    expect((await waitedMs({ acceptTimeoutMs: 31 * 60_000 })).length).toBeLessThan(4_000);
  });
});

type GiveUpParams = Readonly<{
  isWaiting: boolean;
  hasStartedMeanwhile?: boolean;
}>;

const giveUp = async ({ isWaiting, hasStartedMeanwhile = false }: GiveUpParams) => {
  const runId = brandId<ProviderRunId>({ value: 'run-harborline' });
  const agentId = brandId<AgentId>({ value: 'agent-harborline' });
  const sessionId = brandId<SessionId>({ value: 'session-harborline' });
  const clock = { ms: 0 };
  const run = { hasStarted: false };
  const cancelStart = vi.fn(async () => {
    run.hasStarted = hasStartedMeanwhile;
    return isWaiting;
  });
  const outcome = await startDeliveredTurn({
    deps: {
      sendTurn: () => new Promise(() => undefined),
      lookupDeliveryRun: vi.fn(async () => (run.hasStarted ? { runId, isLive: true } : null)),
      readRunCostUsd: vi.fn(async () => null),
      sleep: async ({ ms }) => {
        clock.ms += ms;
      },
      nowMs: () => clock.ms,
      cancelStart,
    },
    input: { sessionId, agentId, content: 'Go' },
    runId,
    deliveryId: 'delivery-harborline',
    acceptTimeoutMs: 1_000,
    onEnded: vi.fn(),
  });
  return { outcome, cancelStart, agentId, sessionId, runId };
};

describe('giving up a start that took too long', () => {
  it('cancels the start first, then says the folder is busy', async () => {
    const { outcome, cancelStart, agentId, sessionId } = await giveUp({ isWaiting: true });

    expect(cancelStart).toHaveBeenCalledExactlyOnceWith({ sessionId, agentId });
    expect(outcome).toMatchObject({ kind: 'refused', isLeaseDenied: true });
  });

  it('says it did not start when it was not waiting for the folder', async () => {
    const { outcome } = await giveUp({ isWaiting: false });

    expect(outcome).toMatchObject({ kind: 'refused', isLeaseDenied: false });
  });

  it('reports a start that got through while it was cancelled as started', async () => {
    const { outcome, runId } = await giveUp({ isWaiting: false, hasStartedMeanwhile: true });

    expect(outcome).toEqual({ kind: 'started', runId });
  });
});

describe('a writer slower than the asks', () => {
  it('keeps asking until the start window has passed on the clock, however fast a sleep returns', async () => {
    const runId = brandId<ProviderRunId>({ value: 'run-harborline' });
    const asks = { count: 0 };
    const outcome = await startDeliveredTurn({
      deps: {
        sendTurn: () => new Promise(() => undefined),
        lookupDeliveryRun: vi.fn(async () => {
          asks.count += 1;
          return asks.count > 200 ? { runId, isLive: true } : null;
        }),
        readRunCostUsd: vi.fn(async () => null),
        sleep: async () => undefined,
        nowMs: () => asks.count,
      },
      input: { sessionId: brandId<SessionId>({ value: 'session-harborline' }), content: 'Go' },
      runId,
      deliveryId: 'delivery-harborline',
      acceptTimeoutMs: 1_000,
      onEnded: vi.fn(),
    });

    expect(outcome).toEqual({ kind: 'started', runId });
    expect(asks.count).toBe(201);
  });
});
