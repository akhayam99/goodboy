import { NOT_AVAILABLE } from '../../voice/tools/look/untrusted/NOT_AVAILABLE';
import type { UntrustedRead } from '../../voice/tools/look/untrusted/untrustedRead';
import type { LookResult, LookSource } from './threadLookTypes';

type Params = {
  readonly source: string;
  readonly read: UntrustedRead;
  readonly sources: ReadonlyArray<LookSource>;
  readonly note?: string;
  readonly isMeeting?: boolean;
};

const CUT = 'Only a part fits here: say so if it matters.';

export const lookResultOf = ({
  source,
  read,
  sources,
  note,
  isMeeting = false,
}: Params): LookResult => {
  const { text, source: _, isTruncated, concluded, ...facts } = read;
  const isRead = !concluded.startsWith(NOT_AVAILABLE);
  const notes = [...(isTruncated ? [CUT] : []), ...(note === undefined ? [] : [note])];
  return {
    source,
    text: [text, ...(Object.keys(facts).length === 0 ? [] : [JSON.stringify(facts)])]
      .filter((part) => part !== '')
      .join('\n'),
    note: notes.length === 0 ? null : notes.join(' '),
    sources: isRead ? sources : sources.map((one) => ({ ...one, read: 'none' })),
    isMeeting: isMeeting && isRead,
  };
};
