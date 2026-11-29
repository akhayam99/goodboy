import type { MeetingTranscriptLine } from '@goodboy/types';
import { wordCountOf } from '../transcriptOf';

type Params = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
};

export const reportWordsOf = ({ lines }: Params): number => wordCountOf({ lines });
