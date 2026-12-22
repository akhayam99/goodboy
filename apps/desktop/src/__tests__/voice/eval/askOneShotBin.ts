import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { extractAuxOutput, getDefaultBinary } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';

type Params = {
  readonly bin: string;
  readonly providerId: ProviderId;
  readonly model: string;
  readonly effort: string | null;
  readonly systemPrompt: string;
  readonly userMessage: string;
};

type OneShotResult = {
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number | null;
  readonly isTimedOut: boolean;
};

type RunParams = {
  readonly bin: string;
  readonly input: string;
  readonly output: string;
};

const TEST_NAME = 'summarize::eval_one_shot::answers_one_eval_prompt';
const SHOWN_ERROR = 300;

const runBin = ({ bin, input, output }: RunParams): Promise<OneShotResult> =>
  new Promise((resolve, reject) => {
    const child = spawn(bin, ['--ignored', '--exact', TEST_NAME], {
      stdio: 'ignore',
      env: { ...process.env, VOICE_EVAL_ONE_SHOT_IN: input, VOICE_EVAL_ONE_SHOT_OUT: output },
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`the one-shot test exited with ${code ?? 'null'}`));
        return;
      }
      resolve(JSON.parse(readFileSync(output, 'utf8')));
    });
  });

export const askOneShotBin = async ({ bin, providerId, ...prompt }: Params): Promise<string> => {
  const folder = mkdtempSync(join(tmpdir(), 'voice-eval-'));
  const input = join(folder, 'prompt.json');
  try {
    writeFileSync(
      input,
      JSON.stringify({ ...prompt, providerId, binary: getDefaultBinary(providerId) }),
    );
    const result = await runBin({ bin, input, output: join(folder, 'answer.json') });
    if (result.isTimedOut || result.exitCode !== 0) {
      const said = result.stderr.trim() === '' ? result.stdout : result.stderr;
      throw new Error(`exit ${result.exitCode ?? 'null'} ${said.trim().slice(-SHOWN_ERROR)}`);
    }
    const answer = extractAuxOutput({ providerId, stdout: result.stdout });
    if (answer.isError) {
      throw new Error(answer.errorMessage ?? 'the model answered with an error');
    }
    return answer.text;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};
