import { voiceToolsOf, type VoiceTool } from '@goodboy/core/voice';
import { isOffered } from '../../../shared/platform/isOffered';
import type { SystemThing } from '../../../shared/platform/offers';

type Params = {
  readonly doTools: ReadonlyArray<VoiceTool>;
};

const NEEDS: ReadonlyMap<string, SystemThing> = new Map([
  ['look.page', 'browserPane'],
  ['look.ports', 'monitoring'],
]);

export const offeredVoiceToolsOf = ({ doTools }: Params): ReadonlyArray<VoiceTool> =>
  voiceToolsOf({ doTools }).filter((tool) => {
    const thing = NEEDS.get(tool.name);
    return thing === undefined || isOffered({ thing });
  });
