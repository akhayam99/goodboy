import type { ScriptRunRecord } from '../../scripts';

type Params = {
  readonly runs: Readonly<Record<string, ScriptRunRecord>> | undefined;
};

export const runningScriptCountOf = ({ runs }: Params): number =>
  Object.values(runs ?? {}).filter((record) => record.status === 'pending').length;
