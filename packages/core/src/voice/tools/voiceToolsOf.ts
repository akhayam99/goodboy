import { CONVERSATION_TOOLS } from './conversationTools';
import { LOOK_TOOLS } from './lookTools';
import type { VoiceTool, VoiceToolRegistry } from './voiceTool';

type Params = {
  readonly doTools: ReadonlyArray<VoiceTool>;
};

export const voiceToolsOf = ({ doTools }: Params): VoiceToolRegistry => [
  ...LOOK_TOOLS,
  ...doTools,
  ...CONVERSATION_TOOLS,
];
