import type { AnyVoiceCommand } from '../voiceCommand';
import { diffStepFileCommand } from './diffStepFileCommand';

export const DIFF_NEXT_FILE: AnyVoiceCommand = diffStepFileCommand({
  id: 'diff.nextFile',
  delta: 1,
  verb: 'Open the next changed file',
  edge: 'This is the last changed file.',
  phrases: {
    it: ['prossimo file', 'file successivo del diff', 'passa al file dopo'],
    en: ['next file', 'next changed file', 'go to the next file in the diff'],
  },
});
