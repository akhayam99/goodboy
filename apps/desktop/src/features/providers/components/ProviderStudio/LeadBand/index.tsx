import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { Band } from '@goodboy/ui';
import { ChatModelRow } from '../DefaultsPanel/ChatModelRow';
import { LeadModelRow } from './LeadModelRow';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly connectedProviderIds: ReadonlyArray<ProviderId>;
};

export const LeadBand = ({ workspaceId, connectedProviderIds }: Props) => (
  <Band variant="card" label="Lead and chats" ariaLabel="Lead and chats" headingLevel={2}>
    <LeadModelRow workspaceId={workspaceId} connectedProviderIds={connectedProviderIds} />
    <ChatModelRow
      workspaceId={workspaceId}
      connectedProviderIds={connectedProviderIds}
      disabled={false}
    />
  </Band>
);
