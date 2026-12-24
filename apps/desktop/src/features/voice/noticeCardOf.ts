import type { VoiceListenNote, VoiceMic } from '../../store/slices/voice/state';
import { cardKeyOf } from './cardKeyOf';
import type { NoticeCard } from './cardViewOf';
import { DOWNLOADING_LINE } from './downloadingLine';

type Params = {
  readonly mic: VoiceMic;
  readonly note: VoiceListenNote | null;
  readonly dismissedKey: string | null;
};

type MicParams = {
  readonly mic: VoiceMic;
};

const micNoticeOf = ({ mic }: MicParams): NoticeCard | null => {
  if (mic === 'blocked') {
    return {
      kind: 'notice',
      id: 'blocked',
      line: 'macOS is blocking the microphone for Goodboy.',
      action: 'openSettings',
    };
  }
  if (mic === 'downloading') {
    return { kind: 'notice', id: 'downloading', line: DOWNLOADING_LINE, action: null };
  }
  return null;
};

export const noticeCardOf = ({ mic, note, dismissedKey }: Params): NoticeCard | null => {
  const notice: NoticeCard | null =
    note === null
      ? micNoticeOf({ mic })
      : { kind: 'notice', id: note.text, line: note.text, action: null };
  return notice === null || cardKeyOf({ view: notice }) === dismissedKey ? null : notice;
};
