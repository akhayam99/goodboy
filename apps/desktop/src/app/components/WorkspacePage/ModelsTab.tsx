import { SettingRow } from '../../../features/settings/settingRow';
import { DefaultsBands } from '../../../features/providers/components/ProviderStudio/DefaultsPanel/DefaultsBands';
import { VoiceRoutingPicker } from '../../../features/voice/components/VoiceRoutingPicker';
import { EveryRunModels } from '../../../features/workflows/components/EveryRun/EveryRunModels';
import { NAMES } from '../../../shared/utils/names';
import type { WorkspaceTabProps } from './tabProps';

export const ModelsTab = ({ workspaceId }: WorkspaceTabProps) => (
  <>
    <DefaultsBands
      workspaceId={workspaceId}
      voiceRow={
        <SettingRow label={`${NAMES.assistant}, when you speak`} rowKey="voice-model">
          <VoiceRoutingPicker workspaceId={workspaceId} sessionId={null} />
        </SettingRow>
      }
    />
    <EveryRunModels workspaceId={workspaceId} />
  </>
);
