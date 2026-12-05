import {
  parseCodexJsonLine,
  parseCopilotJsonLine,
  parseCursorStreamLine,
  parseGeminiJsonLine,
  parseOpenCodeJsonLine,
  parseStreamJsonLine,
  type ParseContext,
} from '@goodboy/core/providers';
import type { ProviderId, TurnEvent } from '@goodboy/types';

type Params = {
  readonly provider: ProviderId;
  readonly line: string;
  readonly ctx: ParseContext;
};

export const parseProviderLine = ({ provider, line, ctx }: Params): ReadonlyArray<TurnEvent> => {
  switch (provider) {
    case 'anthropic':
    case 'acp':
      return parseStreamJsonLine(line, ctx);
    case 'cursor':
      return parseCursorStreamLine(line, ctx);
    case 'codex':
      return parseCodexJsonLine(line, ctx);
    case 'gemini':
      return parseGeminiJsonLine(line, ctx);
    case 'copilot':
      return parseCopilotJsonLine({ line, ctx });
    case 'opencode':
    case 'openrouter':
    case 'moonshot':
    case 'custom':
      return parseOpenCodeJsonLine({ line, ctx });
    default: {
      const exhaustive: never = provider;
      return exhaustive;
    }
  }
};
