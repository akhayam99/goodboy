import type { AutoDeliveredResult, AutoRefusal } from '../../../store/slices/auto-view/state';

type Params = {
  readonly deliveredResults: ReadonlyArray<AutoDeliveredResult>;
  readonly refusals: ReadonlyArray<AutoRefusal>;
  readonly keyByDelegationId: ReadonlyMap<string, string>;
};

type RunParams = {
  readonly runId: string;
};

type ResolveParams = {
  readonly runId: string;
  readonly hops: number;
};

export type RunParents = Readonly<{
  parentKeyOf: (params: RunParams) => string | null;
  readKeysOf: (params: RunParams) => ReadonlyArray<string>;
  isMessageOnlyWake: (params: RunParams) => boolean;
}>;

const MAX_HOPS = 16;

export const runParentsOf = ({
  deliveredResults,
  refusals,
  keyByDelegationId,
}: Params): RunParents => {
  const resultsByRun = new Map<string, Array<AutoDeliveredResult>>();
  for (const result of deliveredResults) {
    const list = resultsByRun.get(result.runId) ?? [];
    list.push(result);
    resultsByRun.set(result.runId, list);
  }
  const refusalsByRun = new Map<string, Array<AutoRefusal>>();
  for (const refusal of refusals) {
    if (refusal.readByRunId === null) {
      continue;
    }
    const list = refusalsByRun.get(refusal.readByRunId) ?? [];
    list.push(refusal);
    refusalsByRun.set(refusal.readByRunId, list);
  }
  const resolve = ({ runId, hops }: ResolveParams): string | null => {
    if (hops > MAX_HOPS) {
      return null;
    }
    const results = resultsByRun.get(runId) ?? [];
    for (let index = results.length - 1; index >= 0; index -= 1) {
      const result = results[index];
      const key = result === undefined ? undefined : keyByDelegationId.get(result.delegationId);
      if (key !== undefined) {
        return key;
      }
    }
    const refused = refusalsByRun.get(runId) ?? [];
    const newest = refused[refused.length - 1];
    if (results.length === 0 && newest !== undefined && newest.runId !== runId) {
      return resolve({ runId: newest.runId, hops: hops + 1 });
    }
    return null;
  };
  return {
    parentKeyOf: ({ runId }) => resolve({ runId, hops: 0 }),
    readKeysOf: ({ runId }) =>
      (resultsByRun.get(runId) ?? []).flatMap((result) => {
        const key = keyByDelegationId.get(result.delegationId);
        return key === undefined ? [] : [key];
      }),
    isMessageOnlyWake: ({ runId }) =>
      (resultsByRun.get(runId) ?? []).length === 0 && (refusalsByRun.get(runId) ?? []).length === 0,
  };
};
