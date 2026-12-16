import { spawn } from 'node:child_process';
import { cliModelId, extractAuxOutput, getCheapModel } from '@goodboy/core/providers';

type Params = {
  readonly systemPrompt: string;
  readonly userMessage: string;
};

export type CliAnswer = {
  readonly text: string;
  readonly ms: number;
};

export const askClaudeCli = ({ systemPrompt, userMessage }: Params): Promise<CliAnswer> =>
  new Promise((resolve, reject) => {
    const started = Date.now();
    const model = cliModelId({ provider: 'anthropic', model: getCheapModel('anthropic') });
    const child = spawn('claude', [
      '-p',
      '--model',
      model,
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
      resolve({ text, ms: Date.now() - started });
    });
    child.stdin.end(userMessage);
  });
