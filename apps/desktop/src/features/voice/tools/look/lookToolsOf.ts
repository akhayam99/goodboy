import { toolLinesOf, type VoiceTool } from '@goodboy/core/voice';
import type { AnyVoiceCommand } from '../../../commands/voiceCommand';
import { shortlistOf } from '../../shortlist/shortlistOf';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly tools: ReadonlyArray<VoiceTool>;
  readonly query: string;
};

export type ToolsFound = {
  readonly names: ReadonlyArray<string>;
  readonly text: string;
};

const FOUND_MAX = 8;

export const lookToolsOf = ({ commands, tools, query }: Params): ToolsFound => {
  const names = shortlistOf({
    commands,
    utterance: query,
    place: '',
    isSessionOpen: false,
    focusKinds: [],
    names: [],
    cap: FOUND_MAX,
  });
  const found = tools.filter((tool) => tool.access === 'do' && names.includes(tool.name));
  return {
    names: found.map((tool) => tool.name),
    text:
      found.length === 0
        ? 'No do tool matches those words. Say that part has no tool.'
        : toolLinesOf({ tools: found }).join('\n'),
  };
};
