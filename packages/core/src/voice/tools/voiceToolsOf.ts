import { CONVERSATION_TOOLS } from './conversationTools';
import { LOOK_TOOLS } from './lookTools';
import type { VoiceTool, VoiceToolRegistry } from './voiceTool';

export type ClosedLook = {
  readonly name: string;
  readonly note: string | null;
};

type Params = {
  readonly doTools: ReadonlyArray<VoiceTool>;
  readonly closedLooks?: ReadonlyArray<ClosedLook>;
};

export const voiceToolsOf = ({ doTools, closedLooks = [] }: Params): VoiceToolRegistry => {
  const closed = new Map(closedLooks.map(({ name, note }) => [name, note]));
  const looks = LOOK_TOOLS.flatMap((tool): ReadonlyArray<VoiceTool> => {
    const note = closed.get(tool.name);
    if (note === undefined) {
      return [tool];
    }
    return note === null ? [] : [{ ...tool, description: note, isClosed: true }];
  });
  return [...looks, ...doTools, ...CONVERSATION_TOOLS];
};
