import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { MeetingTranscriptLine } from '@goodboy/types';
import { reportPayloadOf } from '../report/reportPayloadOf';

type Params = {
  readonly canAskRead: boolean;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly names: ReadonlyMap<string, string>;
};

export const askContextOf = ({ canAskRead, lines, names }: Params): string | null => {
  if (!canAskRead) {
    return null;
  }
  const payload = reportPayloadOf({ lines, names });
  if (payload === '') {
    return null;
  }
  return untrustedBlock({ source: 'a meeting transcript', text: payload });
};
