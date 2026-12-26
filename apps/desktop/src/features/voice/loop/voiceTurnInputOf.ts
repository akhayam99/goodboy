import type { VoiceContext, VoiceTool, VoiceToolResult, VoiceTurnInput } from '@goodboy/core/voice';
import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { voiceScreenOf } from '../voiceScreenOf';
import { openWatchLinesOf } from '../watch/openWatchLinesOf';
import { planHereOf } from '../planHereOf';
import { recentLanguagesOf } from '../thread/recentLanguagesOf';
import { replyLanguageOf } from '../thread/replyLanguageOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly tools: ReadonlyArray<VoiceTool>;
  readonly shortlist: ReadonlyArray<string>;
  readonly said: string;
  readonly language: string | null;
  readonly context: VoiceContext | undefined;
  readonly round: number;
  readonly callsLeft: number;
  readonly results: ReadonlyArray<VoiceToolResult>;
  readonly isTainted: boolean;
  readonly isSpoken: boolean;
  readonly isOpenMic: boolean;
  readonly sentResults?: number;
};

const openConfirmOf = ({ state }: Pick<Params, 'state'>): string | null => {
  const pending = planHereOf({ state })?.steps.find(
    (step) => step.pending?.kind === 'confirm',
  )?.pending;
  return pending?.kind === 'confirm' ? pending.text : null;
};

export const voiceTurnInputOf = ({
  state,
  sessionId,
  tools,
  shortlist,
  said,
  language,
  context,
  round,
  callsLeft,
  results,
  isTainted,
  isSpoken,
  isOpenMic,
  sentResults,
}: Params): VoiceTurnInput => ({
  tools,
  shortlist,
  screen: voiceScreenOf({ state, sessionId }),
  utterance: said,
  language: replyLanguageOf({
    said,
    language,
    recent: recentLanguagesOf({ state, turnId: state.voiceLoop?.id ?? null }),
  }),
  ...(context === undefined ? {} : { context }),
  watches: openWatchLinesOf({ state }),
  openConfirm: openConfirmOf({ state }),
  round,
  callsLeft,
  results,
  isTainted,
  isSpoken,
  isOpenMic,
  ...(sentResults === undefined ? {} : { sentResults }),
});
