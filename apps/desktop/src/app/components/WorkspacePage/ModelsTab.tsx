import { SettingRow } from '../../../features/settings/settingRow';
import { DefaultsBands } from '../../../features/providers/components/ProviderStudio/DefaultsPanel/DefaultsBands';
import { VoiceRoutingPicker } from '../../../features/voice/components/VoiceRoutingPicker';
import { EveryRunModels } from '../../../features/workflows/components/EveryRun/EveryRunModels';
import { VOICE_MODEL_COPY } from '../../../features/settings/voiceModelCopy';
import type { WorkspaceTabProps } from './tabProps';

export const ModelsTab = ({ workspaceId }: WorkspaceTabProps) => (
  <>
    <DefaultsBands
      workspaceId={workspaceId}
      voiceRow={
        <SettingRow label={VOICE_MODEL_COPY.label} rowKey="voice-model">
          <VoiceRoutingPicker workspaceId={workspaceId} sessionId={null} />
        </SettingRow>
      }
    />
    <EveryRunModels workspaceId={workspaceId} />
  </>
);
