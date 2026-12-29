import type { ProviderFailureClass } from '@goodboy/core/providers';
import { formatError } from '@goodboy/ui';
import type { SendTurnInput, SendTurnResult } from '../../slices/turn/types';
import { turnRefusalMessage } from '../../slices/turn/refusal/turnRefusalMessage';
import { turnRefusalOf } from '../../slices/turn/refusal/turnRefusalOf';
import type { DeliveryRun, LookupDeliveryRunParams, TurnExit } from './ports';

const DELIVERED_TURN_POLL_MS = 50;
const DELIVERED_TURN_FAST_POLLS = 40;
const DELIVERED_TURN_SLOW_POLL_MS = 500;

type PollPlanParams = {
  readonly acceptTimeoutMs: number;
};

const pollCountOf = ({ acceptTimeoutMs }: PollPlanParams): number => {
  const fastMs = DELIVERED_TURN_FAST_POLLS * DELIVERED_TURN_POLL_MS;
  if (acceptTimeoutMs <= fastMs) {
    return Math.ceil(acceptTimeoutMs / DELIVERED_TURN_POLL_MS);
  }
  return (
    DELIVERED_TURN_FAST_POLLS + Math.ceil((acceptTimeoutMs - fastMs) / DELIVERED_TURN_SLOW_POLL_MS)
  );
};

type PollIntervalParams = {
  readonly poll: number;
};

const pollIntervalOf = ({ poll }: PollIntervalParams): number =>
  poll < DELIVERED_TURN_FAST_POLLS ? DELIVERED_TURN_POLL_MS : DELIVERED_TURN_SLOW_POLL_MS;

export type ReadRunCostParams = Readonly<{ runId: string }>;

export type SleepParams = Readonly<{ ms: number }>;

export type DeliveredTurnDeps = Readonly<{
  sendTurn: (input: SendTurnInput) => Promise<SendTurnResult>;
  lookupDeliveryRun: (params: LookupDeliveryRunParams) => Promise<DeliveryRun | null>;
  readRunCostUsd: (params: ReadRunCostParams) => Promise<number | null>;
  sleep: (params: SleepParams) => Promise<void>;
  nowMs: () => number;
}>;

type DeliveredTurnEnded = Readonly<{
  assistantText: string;
  exit: TurnExit;
  failure: string | null;
  providerFailure: ProviderFailureClass | null;
  costUsd: number | null;
  atLeastUsd: number | null;
  filesTouched: ReadonlyArray<string>;
  durationMs: number;
}>;

export type DeliveredTurnOutcome =
  | Readonly<{ kind: 'started'; runId: string }>
  | Readonly<{ kind: 'duplicate'; runId: string }>
  | Readonly<{ kind: 'refused'; message: string; isLeaseDenied: boolean }>;

export type StartDeliveredTurnParams = Readonly<{
  deps: DeliveredTurnDeps;
  input: Omit<SendTurnInput, 'onSettled' | 'runId' | 'deliveryId'>;
  runId: SendTurnInput['runId'];
  deliveryId: string;
  acceptTimeoutMs: number;
  onEnded: (ended: DeliveredTurnEnded) => void;
}>;

type Captured = Readonly<{
  assistantText: string;
  exit: TurnExit;
  failure: string | null;
  providerFailure: ProviderFailureClass | null;
  filesTouched: ReadonlyArray<string>;
  runId: string;
  earlierRunIds: ReadonlyArray<string>;
}>;

type ExitParams = {
  readonly hasFailed: boolean;
  readonly wasCancelled: boolean;
};

const exitOf = ({ hasFailed, wasCancelled }: ExitParams): TurnExit => {
  if (wasCancelled) {
    return 'cancelled';
  }
  return hasFailed ? 'error' : 'ok';
};

type CostOfParams = {
  readonly deps: Pick<DeliveredTurnDeps, 'readRunCostUsd'>;
  readonly runId: string;
};

type DeliveryCostParams = CostOfParams & {
  readonly earlierRunIds: ReadonlyArray<string>;
};

type DeliveryCost = Pick<DeliveredTurnEnded, 'costUsd' | 'atLeastUsd'>;

const NO_COST: DeliveryCost = { costUsd: null, atLeastUsd: null };

const costOf = async ({ deps, runId }: CostOfParams): Promise<number | null> => {
  try {
    return await deps.readRunCostUsd({ runId });
  } catch {
    return null;
  }
};

const deliveryCostOf = async ({
  deps,
  runId,
  earlierRunIds,
}: DeliveryCostParams): Promise<DeliveryCost> => {
  const lastUsd = await costOf({ deps, runId });
  const earlier = await Promise.all(
    earlierRunIds.map((earlierId) => costOf({ deps, runId: earlierId })),
  );
  const known = [lastUsd, ...earlier].filter((usd) => usd !== null);
  if (known.length === 0) {
    return NO_COST;
  }
  const knownUsd = known.reduce((sum, usd) => sum + usd, 0);
  return lastUsd === null
    ? { costUsd: null, atLeastUsd: knownUsd }
    : { costUsd: knownUsd, atLeastUsd: null };
};

export const startDeliveredTurn = async ({
  deps,
  input,
  runId,
  deliveryId,
  acceptTimeoutMs,
  onEnded,
}: StartDeliveredTurnParams): Promise<DeliveredTurnOutcome> => {
  const startedAt = deps.nowMs();
  let isAccepted = false;
  let isEndReported = false;
  let isSendFinished = false;
  let sendFailure: string | null = null;
  const held: { refusal: Readonly<{ message: string; isLeaseDenied: boolean }> | null } = {
    refusal: null,
  };
  let captured: Captured | null = null;
  const reportEnd = async (): Promise<void> => {
    if (!isAccepted || isEndReported || (captured === null && !isSendFinished)) {
      return;
    }
    isEndReported = true;
    const cost =
      runId === undefined
        ? NO_COST
        : await deliveryCostOf({
            deps,
            runId: captured?.runId ?? runId,
            earlierRunIds: captured?.earlierRunIds ?? [],
          });
    const failure =
      captured === null ? (sendFailure ?? held.refusal?.message ?? null) : captured.failure;
    onEnded({
      assistantText: captured?.assistantText ?? '',
      exit: captured?.exit ?? (failure === null ? 'ok' : 'error'),
      failure,
      providerFailure: captured?.providerFailure ?? null,
      ...cost,
      filesTouched: captured?.filesTouched ?? [],
      durationMs: Math.max(0, deps.nowMs() - startedAt),
    });
  };
  void deps
    .sendTurn({
      ...input,
      ...(runId === undefined ? {} : { runId }),
      deliveryId,
      onSettled: (settled) => {
        captured = {
          assistantText: settled.assistantText,
          exit: exitOf({ hasFailed: settled.hasFailed, wasCancelled: settled.wasCancelled }),
          failure: settled.failureReason ?? null,
          providerFailure: settled.providerFailure ?? null,
          filesTouched: settled.filesTouched,
          runId: settled.runId,
          earlierRunIds: settled.earlierRunIds ?? [],
        };
        void reportEnd();
      },
    })
    .then((result) => {
      const refusal = turnRefusalOf({ result });
      if (refusal !== null) {
        held.refusal = {
          message: turnRefusalMessage({ refusal }),
          isLeaseDenied: refusal === 'folder_busy',
        };
      }
    })
    .catch((error: unknown) => {
      sendFailure = formatError(error);
    })
    .then(() => {
      isSendFinished = true;
      return reportEnd();
    });
  const polls = pollCountOf({ acceptTimeoutMs });
  for (let poll = 0; poll < polls || deps.nowMs() - startedAt < acceptTimeoutMs; poll += 1) {
    const run = await deps.lookupDeliveryRun({ deliveryId });
    if (run !== null) {
      isAccepted = run.runId === runId;
      void reportEnd();
      return isAccepted
        ? { kind: 'started', runId: run.runId }
        : { kind: 'duplicate', runId: run.runId };
    }
    if (isSendFinished) {
      return {
        kind: 'refused',
        message: sendFailure ?? held.refusal?.message ?? 'The turn could not start.',
        isLeaseDenied: held.refusal?.isLeaseDenied === true,
      };
    }
    await deps.sleep({ ms: pollIntervalOf({ poll }) });
  }
  return { kind: 'refused', message: 'The turn did not start in time.', isLeaseDenied: false };
};
