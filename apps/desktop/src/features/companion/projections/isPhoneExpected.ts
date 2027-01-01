import type { CompanionLinkState } from '../../../store/slices/companion-link/state';
import type { BridgeHint } from '../bridge';

type Params = {
  readonly state: Pick<
    CompanionLinkState,
    'companionPhones' | 'companionHint' | 'isCompanionPageOpen'
  >;
  readonly hint: BridgeHint | null;
};

export const isPhoneExpected = ({ state, hint }: Params): boolean =>
  state.isCompanionPageOpen ||
  state.companionPhones.length > 0 ||
  ((state.companionHint ?? hint)?.priorPhoneCount ?? 0) > 0;
