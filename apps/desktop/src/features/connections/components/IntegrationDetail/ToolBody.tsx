import { useState } from 'react';
import { appScrollIntoView } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import type { KeyBinding } from '../../../../store/slices/integrations/verifyKey';
import { hasKeyProblemOf } from '../../model/hasKeyProblemOf';
import type { ToolState } from '../../model/toolStateOf';
import { ToolUsesSection } from '../ToolUsesSection';
import { AccountSection } from './AccountSection';
import { CHANNELS_SECTION_ID } from './channelsSectionId';
import { KeyProblemNotice } from './KeyProblemNotice';
import { RenewAccount } from './RenewAccount';
import { ToolOwnSections } from './ToolOwnSections';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly workspaceName: string;
  readonly binding: KeyBinding;
  readonly label: string;
  readonly toolState: ToolState;
};

const openChannels = (): void => {
  appScrollIntoView({ element: document.getElementById(CHANNELS_SECTION_ID), block: 'start' });
};

export const ToolBody = ({ workspaceId, workspaceName, binding, label, toolState }: Props) => {
  const [isRenewing, setIsRenewing] = useState(false);
  const hasKeyProblem = hasKeyProblemOf({ toolState });
  const renew = () => setIsRenewing(true);

  return (
    <>
      {isRenewing ? (
        <RenewAccount
          workspaceId={workspaceId}
          binding={binding}
          label={label}
          onDone={() => setIsRenewing(false)}
        />
      ) : null}
      {hasKeyProblem && !isRenewing ? (
        <KeyProblemNotice
          label={label}
          isRefused={toolState.kind === 'keyRefused'}
          onRenew={renew}
        />
      ) : null}
      <ToolUsesSection
        workspaceId={workspaceId}
        workspaceName={workspaceName}
        tool={binding.provider}
        isPaused={hasKeyProblem}
        onOpenChannels={openChannels}
      />
      <AccountSection binding={binding} canRenew={!isRenewing && !hasKeyProblem} onRenew={renew} />
      <ToolOwnSections workspaceId={workspaceId} binding={binding} />
    </>
  );
};
