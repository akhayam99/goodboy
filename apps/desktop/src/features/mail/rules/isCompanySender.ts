import { hasCompanyName } from './hasCompanyName';
import { MAIL_ROLE_ADDRESS } from './MAIL_ROLE_ADDRESS';
import { mailNamePartsOf } from './mailNamePartsOf';
import type { MailPerson } from './mailRuleTypes';

type Params = { readonly from: MailPerson };

export const isCompanySender = ({ from }: Params): boolean => {
  if (hasCompanyName({ from })) {
    return true;
  }
  const isRole =
    MAIL_ROLE_ADDRESS.shared.test(from.address) || MAIL_ROLE_ADDRESS.campaign.test(from.address);
  return isRole && mailNamePartsOf({ from }).words.length === 0;
};
