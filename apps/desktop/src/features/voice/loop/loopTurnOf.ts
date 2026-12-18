import type { VoiceHistorySource, VoiceHistoryStatus, VoiceTurnItem } from '@goodboy/types';
import type { VoiceTurnEntry } from '../../../store/slices/voice/state';
import { turnEntryOf } from '../turnEntryOf';

type Params = {
  readonly id: string;
  readonly said: string;
  readonly source: VoiceHistorySource;
  readonly language: string | null;
  readonly outcome: string;
  readonly status: VoiceHistoryStatus;
  readonly createdAt: string;
  readonly meta: Pick<VoiceTurnEntry, 'threadId' | 'workspaceId' | 'place'>;
  readonly isTainted: boolean;
  readonly items: ReadonlyArray<VoiceTurnItem>;
};

export const loopTurnOf = ({ language, meta, ...rest }: Params): VoiceTurnEntry =>
  turnEntryOf({
    ...rest,
    ...meta,
    languages: language === null ? [] : [language],
    steps: [],
  });
