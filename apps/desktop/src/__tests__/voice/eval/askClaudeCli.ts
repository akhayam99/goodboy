import { spawn } from 'node:child_process';
import { parse } from 'node:path';
import { extractAuxOutput } from '@goodboy/core/providers';
import { claudeCliArgsOf } from './claudeCliArgsOf';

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
    const child = spawn('claude', [...claudeCliArgsOf({ systemPrompt, isStreaming: false })], {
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
