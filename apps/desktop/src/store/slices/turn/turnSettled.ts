import type { AgentId } from '@goodboy/types';

type Params = Readonly<{
  agentId: AgentId;
}>;

type ActiveTurn = {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  count: number;
  processGoneSince: number | null;
  readonly bound: Set<AgentId>;
};

const SETTLE_CEILING_MS = 5 * 60 * 1000;

const active = new Map<AgentId, ActiveTurn>();

export const markTurnActive = ({ agentId }: Params): void => {
  const existing = active.get(agentId);
  if (existing !== undefined) {
    existing.count += 1;
    existing.processGoneSince = null;
    return;
  }
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  active.set(agentId, { promise, resolve, count: 1, processGoneSince: null, bound: new Set() });
};

export const markTurnSettled = ({ agentId }: Params): void => {
  const existing = active.get(agentId);
  if (existing === undefined) {
    return;
  }
  existing.count -= 1;
  if (existing.count > 0) {
    return;
  }
  active.delete(agentId);
  existing.resolve();
};

type BindParams = Params &
  Readonly<{
    boundAgentId: AgentId;
  }>;

export const bindTurnAgent = ({ agentId, boundAgentId }: BindParams): void => {
  active.get(agentId)?.bound.add(boundAgentId);
};

const openTurnOf = ({ agentId }: Params): ActiveTurn | undefined => {
  const own = active.get(agentId);
  if (own !== undefined) {
    return own;
  }
  for (const entry of active.values()) {
    if (entry.bound.has(agentId)) {
      return entry;
    }
  }
  return undefined;
};

export const markTurnRunLive = ({ agentId }: Params): void => {
  const existing = openTurnOf({ agentId });
  if (existing !== undefined) {
    existing.processGoneSince = null;
  }
};

export const isTurnSettling = ({
  agentId,
  nowMs,
}: Params & Readonly<{ nowMs: number }>): boolean => {
  const existing = openTurnOf({ agentId });
  if (existing === undefined) {
    return false;
  }
  existing.processGoneSince ??= nowMs;
  return nowMs - existing.processGoneSince < SETTLE_CEILING_MS;
};

export const waitTurnSettled = ({ agentId }: Params): Promise<void> =>
  active.get(agentId)?.promise ?? Promise.resolve();

type WaitForParams = Params &
  Readonly<{
    ms: number;
  }>;

export const waitTurnSettledFor = async ({ agentId, ms }: WaitForParams): Promise<void> => {
  const existing = active.get(agentId);
  if (existing === undefined) {
    return;
  }
  const timer: { id: ReturnType<typeof setTimeout> | undefined } = { id: undefined };
  const ceiling = new Promise<void>((done) => {
    timer.id = setTimeout(done, ms);
  });
  await Promise.race([existing.promise, ceiling]);
  clearTimeout(timer.id);
};

export const isTurnActive = ({ agentId }: Params): boolean => active.has(agentId);
