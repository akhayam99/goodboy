import { heldModeOf, toolModeWithin } from '@goodboy/core/auto';
import type { ProviderId, Session } from '@goodboy/types';
import { useAutoLevel } from '../../../../shared/hooks/useAutoLevel';
import { useModeHold } from '../../../../shared/hooks/useModeHold';
import { PermissionModePicker } from '../PermissionModePicker';

type Props = {
  readonly session: Session;
  readonly activeProvider: ProviderId;
  readonly isLead: boolean;
};

export const LeadModePicker = ({ session, activeProvider, isLead }: Props) => {
  const { level } = useAutoLevel({ workspaceId: session.workspaceId, sessionId: session.id });
  const rules = useModeHold({ workspaceId: session.workspaceId, sessionId: null });
  const { chosen } = useModeHold({ workspaceId: session.workspaceId, sessionId: session.id });
  if (isLead && heldModeOf({ level, chosen }) === null) {
    return null;
  }
  return (
    <PermissionModePicker
      session={session}
      activeProvider={activeProvider}
      hasShortcut={!isLead}
      lead={{
        mode: toolModeWithin({ level, chosen }),
        base: toolModeWithin({ level, chosen: rules.chosen }),
        rules: rules.chosen,
      }}
    />
  );
};
