import { appendTurnEvent } from './appendTurnEvent';
import { readTranscriptTrim } from './readTranscriptTrim';
import { turnEventLosses } from './turnEventLosses';
import type { SliceDeps } from '../../slice-types';

export const createTranscriptsSlice = ({ set, get }: SliceDeps) => {
  turnEventLosses.connect({ get });
  return {
    appendTurnEvent: appendTurnEvent(set),
    readTranscriptTrim,
  };
};
