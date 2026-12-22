import type { AppStore } from '../../../../../store/store';
import type { CaseWorld } from './caseWorld';
import { REVIEW_BLANK_STATE } from './reviewBlankState';

type Params = {
  readonly state: Partial<AppStore>;
};

export const reviewCaseOf = ({ state }: Params): CaseWorld => ({
  state: { ...REVIEW_BLANK_STATE, ...state },
  invoke: {},
  warm: async () => undefined,
});
