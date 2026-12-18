import { voiceArgLineOf } from '../voiceArgLineOf';
import type { VoiceTool, VoiceToolAccess } from './voiceTool';

type Params = {
  readonly tools: ReadonlyArray<VoiceTool>;
};

type ToolParams = {
  readonly tool: VoiceTool;
};

const SECTIONS: ReadonlyArray<{ readonly access: VoiceToolAccess; readonly title: string }> = [
  { access: 'look', title: 'Look tools (read only):' },
  { access: 'do', title: 'Do tools (change something):' },
  { access: 'ask', title: 'Ask tool:' },
  { access: 'say', title: 'Say tool:' },
];

const toolLineOf = ({ tool }: ToolParams): string => {
  const args = tool.args.map((arg) => voiceArgLineOf({ arg })).join(', ');
  const flag = tool.isUntrusted ? ' [untrusted text]' : '';
  return `- ${tool.name}(${args})${flag} ${tool.description}`.trimEnd();
};

export const toolLinesOf = ({ tools }: Params): ReadonlyArray<string> =>
  SECTIONS.flatMap(({ access, title }) => {
    const group = tools.filter((tool) => tool.access === access);
    return group.length === 0 ? [] : [title, ...group.map((tool) => toolLineOf({ tool })), ''];
  }).slice(0, -1);
