import type { ReactNode } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../../store';
import { LeadBand } from '../LeadBand';
import { ProvidersBand } from '../ProvidersBand';
import { WeightsBand } from '../WeightsBand';
import { SavedModelsNotice } from './SavedModelsNotice';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly voiceRow: ReactNode;
};

export const DefaultsBands = ({ workspaceId, voiceRow }: Props) => {
  const connectedProviderIds = useAppStore(
    useShallow((state) =>
      state.providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id),
    ),
  );

  return (
    <>
      <div className="flex max-w-[var(--form)] flex-col gap-section">
        <LeadBand
          workspaceId={workspaceId}
          connectedProviderIds={connectedProviderIds}
          voiceRow={voiceRow}
        />
        <ProvidersBand workspaceId={workspaceId} />
      </div>
      <WeightsBand workspaceId={workspaceId} />
      <SavedModelsNotice workspaceId={workspaceId} />
    </>
  );
};
