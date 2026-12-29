import { parsedModelStatusOf } from '../../../shared/speechModel/parsedModelStatusOf';
import { transcribeCommands } from '../../../shared/speechModel/transcribeCommands';
import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';
import { reportChipError } from './reportChipError';
import { computerWord } from '../../../shared/platform/computerWord';

const UNAVAILABLE_TITLE = `Transcription isn't available on this ${computerWord()}`;
const UNAVAILABLE_LINE = "The speech model isn't offered for this build.";

export const transcribableStatusOf = async (): Promise<ModelStatus | null> => {
  const status = parsedModelStatusOf({ value: await transcribeCommands.status() });
  if (status === null || status.state === 'not-offered' || status.state === 'unpublished') {
    reportChipError({ title: UNAVAILABLE_TITLE, error: new Error(UNAVAILABLE_LINE) });
    return null;
  }
  return status;
};
