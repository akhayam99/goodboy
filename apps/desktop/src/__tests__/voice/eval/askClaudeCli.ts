import { spawn } from 'node:child_process';
import { AUTO_DEFAULTS, cliModelId, extractAuxOutput } from '@goodboy/core/providers';

type Params = {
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

export const askClaudeCli = ({ systemPrompt, userMessage }: Params): Promise<CliAnswer> =>
  new Promise((resolve, reject) => {
    const started = Date.now();
    const pick = AUTO_DEFAULTS.anthropic.voice_coordinator[0];
    const model =
      process.env['VOICE_EVAL_MODEL'] ??
      cliModelId({ provider: 'anthropic', model: pick?.key ?? 'sonnet' });
    const effort = process.env['VOICE_EVAL_EFFORT'] ?? pick?.effort ?? 'medium';
    const child = spawn('claude', [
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
      'json',
      '--no-session-persistence',
      '--strict-mcp-config',
      '--tools',
      '',
      '--disallowedTools',
      'mcp__*',
    ]);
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
