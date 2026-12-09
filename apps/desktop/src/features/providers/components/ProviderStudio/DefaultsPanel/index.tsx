import { PageGuideButton } from '../../../../../shared/components/PageGuideButton';
import type { WorkspaceId } from '@goodboy/types';
import { PaneShell } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../../store';
import { NAMES } from '../../../../../shared/utils/names';
import { LeadBand } from '../LeadBand';
import { ProvidersBand } from '../ProvidersBand';
import { WeightsBand } from '../WeightsBand';
import { SavedModelsNotice } from './SavedModelsNotice';
import { SETTINGS_PANE_ENTRY } from '../../../../settings/components/SettingsStudio/settingsPaneEntry';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly scopeLabel?: string | null;
  readonly focusSection?: string;
};

export const DefaultsPanel = ({ workspaceId, scopeLabel = null }: Props) => {
  const connectedProviderIds = useAppStore(
    useShallow((state) =>
      state.providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id),
    ),
  );

  return (
    <PaneShell
      scroll="body"
      animationClassName={SETTINGS_PANE_ENTRY}
      title={NAMES.models}
      guide={<PageGuideButton place="settingsModels" />}
      meta={scopeLabel ?? undefined}
    >
      <SavedModelsNotice workspaceId={workspaceId} />
      <ProvidersBand workspaceId={workspaceId} />
      <WeightsBand workspaceId={workspaceId} />
      <LeadBand workspaceId={workspaceId} connectedProviderIds={connectedProviderIds} />
    </PaneShell>
  );
};
