import { AUTO_DEFAULTS, cliModelId } from '@goodboy/core/providers';

type Params = {
  readonly systemPrompt: string;
  readonly isStreaming: boolean;
};

export const claudeCliArgsOf = ({ systemPrompt, isStreaming }: Params): ReadonlyArray<string> => {
  const pick = AUTO_DEFAULTS.anthropic.voice_coordinator[0];
  const model =
    process.env['VOICE_EVAL_MODEL'] ??
    cliModelId({ provider: 'anthropic', model: pick?.key ?? 'sonnet' });
  const effort = process.env['VOICE_EVAL_EFFORT'] ?? pick?.effort ?? 'medium';
  return [
    '-p',
    '--model',
    model,
    '--effort',
    effort,
    '--system-prompt',
    systemPrompt,
    '--setting-sources',
    '',
    '--output-format',
    isStreaming ? 'stream-json' : 'json',
    '--no-session-persistence',
    '--strict-mcp-config',
    '--tools',
    '',
    '--disallowedTools',
    'mcp__*',
    ...(isStreaming ? ['--input-format', 'stream-json', '--verbose'] : []),
  ];
};
