import type { AppStore } from '../../../../../store/store';
import type { CaseWorld } from './caseWorld';

type Params = {
  readonly state: Partial<AppStore>;
  readonly warm?: () => Promise<void>;
};

export const worldOf = ({ state, warm = async () => undefined }: Params): CaseWorld => ({
  state,
  invoke: {},
  warm,
});
