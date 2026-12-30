import { voiceSystemPromptOf, type ClosedLook } from '@goodboy/core/voice';
import { offeredVoiceToolsOf } from '../../../../features/voice/tools/offeredVoiceToolsOf';

type Params = {
  readonly closedLooks: ReadonlyArray<ClosedLook>;
};

export const sparePromptOf = ({ closedLooks }: Params): string =>
  voiceSystemPromptOf({ tools: offeredVoiceToolsOf({ doTools: [], closedLooks }) });
