import type {
  HandleTable,
  VoiceToolCall,
  VoiceToolRegistry,
  VoiceToolResult,
} from '@goodboy/core/voice';
import type { VoiceTurnItem, WorkspaceId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import type { ResolvedValue } from '../../../../features/commands/resolvedArgs';
import type { PrivateReadId } from '../../../../features/voice/privateReads/privateReadTypes';
import { lookToolsOf } from '../../../../features/voice/tools/look/lookToolsOf';
import type { AppStore } from '../../../store';
import { lookOnce } from './lookOnce';

type Params = {
  readonly looks: ReadonlyArray<VoiceToolCall>;
  readonly state: AppStore;
  readonly tools: VoiceToolRegistry;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly handles: HandleTable<ResolvedValue>;
  readonly workspaceId: WorkspaceId | null;
  readonly now: number;
};

type LookRound = {
  readonly results: ReadonlyArray<VoiceToolResult>;
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly foundTools: ReadonlyArray<string>;
  readonly privateReads: ReadonlyArray<PrivateReadId>;
  readonly isRead: boolean;
  readonly isOutside: boolean;
  readonly isOfOthers: boolean;
};

type ToolsParams = Pick<Params, 'commands' | 'tools'> & {
  readonly call: VoiceToolCall;
};

const NOTHING: LookRound = {
  results: [],
  items: [],
  foundTools: [],
  privateReads: [],
  isRead: false,
  isOutside: false,
  isOfOthers: false,
};

const toolsLookOf = ({ call, commands, tools }: ToolsParams): LookRound => {
  const { query } = call.args;
  const found = lookToolsOf({ commands, tools, query: typeof query === 'string' ? query : '' });
  const argsLine = JSON.stringify(call.args);
  return {
    ...NOTHING,
    foundTools: found.names,
    results: [{ tool: call.tool, argsLine, text: found.text, isUntrusted: false }],
  };
};

export const lookRound = ({ looks, commands, ...params }: Params): LookRound =>
  looks.reduce<LookRound>((round, call) => {
    const { tools } = params;
    if (call.tool === 'look.tools') {
      const { foundTools, results } = toolsLookOf({ call, commands, tools });
      return {
        ...round,
        foundTools: [...round.foundTools, ...foundTools],
        results: [...round.results, ...results],
      };
    }
    const look = lookOnce({ call, ...params });
    return {
      ...round,
      results: [...round.results, look.result],
      items: [...round.items, look.item],
      privateReads: [
        ...round.privateReads,
        ...(look.privateRead === null ? [] : [look.privateRead]),
      ],
      isRead: round.isRead || look.isRead,
      isOutside: round.isOutside || look.isOutside,
      isOfOthers: round.isOfOthers || look.isOfOthers,
    };
  }, NOTHING);
