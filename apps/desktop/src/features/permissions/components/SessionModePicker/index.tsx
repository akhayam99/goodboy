import type { ProviderId, Session } from '@goodboy/types';
import { PermissionModePicker } from '../PermissionModePicker';
import { LeadModePicker } from './LeadModePicker';

type Props = {
  readonly session: Session;
  readonly activeProvider: ProviderId;
  readonly hasLead: boolean;
  readonly isLead: boolean;
};

export const SessionModePicker = ({ session, activeProvider, hasLead, isLead }: Props) => {
  if (hasLead) {
    return <LeadModePicker session={session} activeProvider={activeProvider} isLead={isLead} />;
  }
  return <PermissionModePicker session={session} activeProvider={activeProvider} />;
};
