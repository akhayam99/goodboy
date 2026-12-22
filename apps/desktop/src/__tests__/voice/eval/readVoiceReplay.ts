import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ReplayFile } from './loopEvalTypes';

export const readVoiceReplay = (): ReplayFile =>
  JSON.parse(
    readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'voice-replay.json'),
      'utf8',
    ),
  );
