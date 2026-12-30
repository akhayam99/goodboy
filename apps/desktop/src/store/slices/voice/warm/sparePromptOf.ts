import { voiceSystemPromptOf, voiceToolsOf, type ClosedLook } from '@goodboy/core/voice';

type Params = {
  readonly closedLooks: ReadonlyArray<ClosedLook>;
};

export const sparePromptOf = ({ closedLooks }: Params): string =>
  voiceSystemPromptOf({ tools: voiceToolsOf({ doTools: [], closedLooks }) });
