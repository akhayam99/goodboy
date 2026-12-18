import type { AnyVoiceCommand } from '../voiceCommand';
import { diffStepFileCommand } from './diffStepFileCommand';

export const DIFF_PREV_FILE: AnyVoiceCommand = diffStepFileCommand({
  id: 'diff.prevFile',
  delta: -1,
  verb: 'Open the previous changed file',
  edge: 'This is the first changed file.',
  phrases: {
    it: ['file precedente', 'file precedente del diff', 'torna al file prima'],
    en: ['previous file', 'previous changed file', 'go back to the previous file in the diff'],
  },
});
