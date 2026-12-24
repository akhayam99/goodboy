import type { ModelStatus } from '../../shared/speechModel/transcribeTypes';
import type { ModelLine } from '../transcribe/modelStatusLineOf';
import { DOWNLOADING_LINE } from './downloadingLine';

type Params = {
  readonly status: ModelStatus | null;
  readonly line: ModelLine | null;
};

export const downloadTitleOf = ({ status, line }: Params): string => {
  if (status?.state === 'ready') {
    return 'The speech model is ready. Click the microphone to talk.';
  }
  if (line !== null && line.action === 'retry') {
    return line.text;
  }
  const percent = line?.percent ?? null;
  return percent === null
    ? DOWNLOADING_LINE
    : `The speech model is downloading, ${percent} percent. Typing works now.`;
};
