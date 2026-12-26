import type { ReactNode } from 'react';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { Band } from '@goodboy/ui';
import { SettingRow } from '../../../../settings/settingRow';
import { ChatModelRow } from '../DefaultsPanel/ChatModelRow';
import { LeadModelRow } from './LeadModelRow';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly connectedProviderIds: ReadonlyArray<ProviderId>;
  readonly voiceRow: ReactNode;
};

const LABEL = 'Who works with what';

const AGENTS_HELP =
  'The Lead asks for a heavy, a standard or a light model. Goodboy takes the first with room.';

export const LeadBand = ({ workspaceId, connectedProviderIds, voiceRow }: Props) => (
  <Band inset="content" label={LABEL} ariaLabel={LABEL} headingLevel={2}>
    <LeadModelRow workspaceId={workspaceId} connectedProviderIds={connectedProviderIds} />
    <SettingRow label="Agents" help={AGENTS_HELP} />
    <ChatModelRow
      workspaceId={workspaceId}
      connectedProviderIds={connectedProviderIds}
      disabled={false}
    />
    {voiceRow}
  </Band>
);
