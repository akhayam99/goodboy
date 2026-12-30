import { voiceToolsOf, type ClosedLook, type VoiceTool } from '@goodboy/core/voice';
import { isOffered } from '../../../shared/platform/isOffered';
import type { SystemThing } from '../../../shared/platform/offers';
import { PRIVATE_READS } from '../privateReads/PRIVATE_READS';

type Params = {
  readonly doTools: ReadonlyArray<VoiceTool>;
  readonly closedLooks?: ReadonlyArray<ClosedLook>;
};

const NEEDS: ReadonlyMap<string, SystemThing> = new Map([
  ['look.page', 'browserPane'],
  ['look.ports', 'monitoring'],
  ...Object.values(PRIVATE_READS).flatMap(({ tools, needs }) =>
    needs === null ? [] : tools.map((tool): [string, SystemThing] => [tool, needs]),
  ),
]);

export const offeredVoiceToolsOf = ({
  doTools,
  closedLooks = [],
}: Params): ReadonlyArray<VoiceTool> =>
  voiceToolsOf({ doTools, closedLooks }).filter((tool) => {
    const thing = NEEDS.get(tool.name);
    return thing === undefined || isOffered({ thing });
  });
