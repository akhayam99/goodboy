import { sampledBirthIdOf } from '../../../store/slices/monitoring/sampledBirthIdOf';
import { portTargetFromStore } from '../../monitoring/portTargetFromStore';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly port: unknown;
};

export const portHolderKeyOf = ({ state, port }: Params): string | null => {
  if (typeof port !== 'number') {
    return null;
  }
  const pid = portTargetFromStore({ state, port })?.facts.holder?.pid ?? null;
  if (pid === null) {
    return null;
  }
  return `${pid}:${sampledBirthIdOf({ snapshot: state.monitorSnapshot, pid }) ?? ''}`;
};
