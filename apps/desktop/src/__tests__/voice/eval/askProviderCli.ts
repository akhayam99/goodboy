import { spawn } from 'node:child_process';
import { parse } from 'node:path';
import { cliModelId, extractAuxOutput } from '@goodboy/core/providers';
import { isProviderId } from '@goodboy/types/helpers';
import { askOneShotBin } from './askOneShotBin';

type Params = {
  readonly providerId: string;
  readonly model: string;
  readonly effort: string | null;
  readonly systemPrompt: string;
  readonly userMessage: string;
};

export type CliAnswer = {
  readonly text: string;
  readonly ms: number;
  readonly cliMs: number | null;
  readonly apiMs: number | null;
};

type DurationParams = {
  readonly stdout: string;
  readonly field: string;
};

type ArgsParams = Pick<Params, 'model' | 'effort' | 'systemPrompt'>;

const durationOf = ({ stdout, field }: DurationParams): number | null => {
  try {
    const parsed: unknown = JSON.parse(stdout);
    const entry =
      typeof parsed === 'object' && parsed !== null
        ? Object.entries(parsed).find(([key]) => key === field)
        : undefined;
    return typeof entry?.[1] === 'number' ? entry[1] : null;
  } catch {
    return null;
  }
};

const claudeArgsOf = ({ model, effort, systemPrompt }: ArgsParams): ReadonlyArray<string> => [
  '-p',
  '--model',
  cliModelId({ provider: 'anthropic', model }),
  ...(effort === null ? [] : ['--effort', effort]),
  '--system-prompt',
  systemPrompt,
  '--setting-sources',
  '',
  '--output-format',
  'json',
  '--no-session-persistence',
  '--strict-mcp-config',
  '--tools',
  '',
  '--disallowedTools',
  'mcp__*',
];

const askClaude = ({
  providerId,
  model,
  effort,
  systemPrompt,
  userMessage,
}: Params): Promise<CliAnswer> =>
  new Promise((resolve, reject) => {
    if (providerId !== 'anthropic') {
      reject(
        new Error(
          `${providerId} needs the running app: its one-shot is built by summarize_session in Rust`,
        ),
      );
      return;
    }
    const started = Date.now();
    const child = spawn('claude', [...claudeArgsOf({ model, effort, systemPrompt })], {
      cwd: parse(process.cwd()).root,
    });
    let stdout = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`exit ${code ?? 'null'}`));
        return;
      }
      const text = extractAuxOutput({ providerId: 'anthropic', stdout }).text;
      resolve({
        text,
        ms: Date.now() - started,
        cliMs: durationOf({ stdout, field: 'duration_ms' }),
        apiMs: durationOf({ stdout, field: 'duration_api_ms' }),
      });
    });
    child.stdin.end(userMessage);
  });

export const askProviderCli = async (params: Params): Promise<CliAnswer> => {
  const bin = process.env['VOICE_EVAL_ONE_SHOT_BIN'] ?? '';
  const { providerId } = params;
  if (bin === '' || !isProviderId(providerId)) {
    return askClaude(params);
  }
  const started = Date.now();
  const text = await askOneShotBin({ ...params, bin, providerId });
  return { text, ms: Date.now() - started, cliMs: null, apiMs: null };
};
