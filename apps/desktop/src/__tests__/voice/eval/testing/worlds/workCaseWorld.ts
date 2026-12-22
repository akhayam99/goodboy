import type { AppStore } from '../../../../../store/store';
import type { CaseWorld } from './caseWorld';

type Params = {
  readonly state: Partial<AppStore>;
};

export const workCaseWorld = ({ state }: Params): CaseWorld => ({
  state,
  invoke: {},
  warm: async () => undefined,
});
