import { useAppStore } from '../../../../store';
import type { BridgeFault } from '../../bridge';
import { useIphoneBarIconStore } from '../../iphoneBarIconStore';
import { linkOf, type Link } from '../../linkOf';
import { useCompanionInitialRead } from '../useCompanionInitialRead';
import { useCompanionLinkPoll } from '../useCompanionLinkPoll';
import { isOffered } from '../../../../shared/platform/isOffered';

type Params = {
  readonly isEnabled: boolean;
};

export type CompanionLink = {
  readonly isShown: boolean;
  readonly link: Link;
  readonly fault: BridgeFault | null;
};

export const useCompanionLink = ({ isEnabled }: Params): CompanionLink => {
  const isOn = useIphoneBarIconStore((state) => state.isShown);
  const status = useAppStore((state) => state.companionStatus);
  const phones = useAppStore((state) => state.companionPhones);
  const hint = useAppStore((state) => state.companionHint);
  const isShown = isEnabled && isOn && isOffered({ thing: 'phone' });
  const hasPrior = (hint?.priorPhoneCount ?? 0) > 0;
  useCompanionInitialRead({ isOn: isShown });
  useCompanionLinkPoll({ isOn: isShown && (phones.length > 0 || hasPrior) });
  return {
    isShown,
    link: linkOf({ status, phones, hint }),
    fault: status?.fault ?? hint?.fault ?? null,
  };
};
