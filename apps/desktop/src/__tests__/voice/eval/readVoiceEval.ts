import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { EvalFile } from './voiceEvalTypes';

export const VOICE_EVAL_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  'fixtures',
  'voice-eval.json',
);

export const readVoiceEval = (): EvalFile => JSON.parse(readFileSync(VOICE_EVAL_PATH, 'utf8'));
