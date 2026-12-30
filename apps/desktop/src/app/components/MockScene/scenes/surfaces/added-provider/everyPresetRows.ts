import { ACP_PRESETS, CUSTOM_PRESETS, checkAcpCommand } from '@goodboy/core/providers';
import {
  brandId,
  type AcpAgent,
  type AcpAgentId,
  type CustomProvider,
  type CustomProviderId,
  type IsoDateTime,
} from '@goodboy/types';

type PresetRows = {
  readonly acpAgents: ReadonlyArray<AcpAgent>;
  readonly customProviders: ReadonlyArray<CustomProvider>;
};

const ADDED_AT = brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' });

export const everyPresetRows = (): PresetRows => ({
  acpAgents: ACP_PRESETS.map((preset) => {
    const checked = checkAcpCommand(preset);
    return {
      id: brandId<AcpAgentId>({ value: `scene-agent-${preset.key}` }),
      name: preset.name,
      command: preset.command,
      args: checked.kind === 'ok' ? checked.args : [],
      createdAt: ADDED_AT,
    };
  }),
  customProviders: CUSTOM_PRESETS.map((preset) => ({
    id: brandId<CustomProviderId>({ value: `scene-provider-${preset.key}` }),
    name: preset.name,
    baseUrl: preset.baseUrl,
    createdAt: ADDED_AT,
    models: [
      {
        id: 'harbor-large',
        label: 'harbor-large',
        isEnabled: true,
        inputPerMtok: null,
        outputPerMtok: null,
      },
    ],
  })),
});
