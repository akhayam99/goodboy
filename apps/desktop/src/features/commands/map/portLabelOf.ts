import { portTargetFromStore } from '../../monitoring/portTargetFromStore';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly port: number;
};

export const portLabelOf = ({ state, port }: Params): string => {
  const name = portTargetFromStore({ state, port })?.facts.holder?.name ?? '';
  return name === '' ? `port ${port}` : `${name} on port ${port}`;
};
