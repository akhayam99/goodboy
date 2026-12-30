import { VOICE_MEMORY_LIMITS, type HandleTable, type VoiceTurnAnswer } from '@goodboy/core/voice';
import type { VoiceFocusRef, VoiceTurnItem } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { rowsShownOf } from '../thread/rowsShownOf';
import { MEETING_ARG_KIND } from '../tools/look/untrusted/meetings/meetingArgKind';
import { phraseReadsOf } from '../tools/look/untrusted/phraseReadsOf';
import { THREAD_ARG_KIND } from '../tools/look/untrusted/threads/threadArgKind';
import { targetRefOf } from './targetRefOf';

type Params = {
  readonly answer: Extract<VoiceTurnAnswer, { kind: 'say' }>;
  readonly handles: HandleTable<ResolvedValue>;
  readonly state: AppStore;
  readonly lastLookAt: number | null;
};

type AnswerItems = {
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly refs: ReadonlyArray<VoiceFocusRef>;
};

export const answerItemsOf = ({ answer, handles, state, lastLookAt }: Params): AnswerItems => {
  const now = Date.now();
  const { withoutReport, naming } = phraseReadsOf({ handles });
  const [lone, ...others] = withoutReport;
  const meetingId = others.length === 0 ? lone : undefined;
  const offered =
    meetingId === undefined ? [] : [handles.handleOf({ kind: MEETING_ARG_KIND, value: meetingId })];
  const isThreadGiven = answer.targets.some(
    (handle) => handles.entryOf({ handle })?.kind === THREAD_ARG_KIND,
  );
  const named = isThreadGiven ? [] : naming;
  const refs = [...new Set([...answer.targets, ...offered, ...named])]
    .flatMap((handle) => targetRefOf({ handle, handles, state, now }))
    .slice(0, VOICE_MEMORY_LIMITS.rows);
  return {
    refs,
    items: [
      {
        kind: 'answer',
        markdown: answer.text,
        refs: refs.length === 1 ? rowsShownOf({ refs, rows: refs, sentence: answer.text }) : refs,
        asOf: lastLookAt === null ? null : new Date(lastLookAt).toISOString(),
      },
      ...(meetingId === undefined ? [] : [{ kind: 'reportOffer' as const, meetingId }]),
    ],
  };
};
