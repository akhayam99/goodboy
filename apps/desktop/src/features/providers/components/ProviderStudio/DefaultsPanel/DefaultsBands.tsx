import type { WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../../store';
import { LeadBand } from '../LeadBand';
import { ProvidersBand } from '../ProvidersBand';
import { WeightsBand } from '../WeightsBand';
import { SavedModelsNotice } from './SavedModelsNotice';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const DefaultsBands = ({ workspaceId }: Props) => {
  const connectedProviderIds = useAppStore(
    useShallow((state) =>
      state.providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id),
    ),
  );

  return (
    <>
      <SavedModelsNotice workspaceId={workspaceId} />
      <ProvidersBand workspaceId={workspaceId} />
      <WeightsBand workspaceId={workspaceId} />
      <LeadBand workspaceId={workspaceId} connectedProviderIds={connectedProviderIds} />
    </>
  );
};
