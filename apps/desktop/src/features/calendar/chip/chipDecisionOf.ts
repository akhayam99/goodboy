import { autoStopLineOf } from './autoStopLineOf';
import type { TranscribeView } from './callChipTranscribeTypes';
import type { ChipDecision, ChipView } from './callChipTypes';
import { endHintLineOf } from './endHintLineOf';

type Params = {
  readonly view: ChipView;
  readonly now: number;
};

type TranscribingParams = {
  readonly view: Extract<TranscribeView, { kind: 'transcribing' }>;
  readonly now: number;
};

const FAULT_PHASES: ReadonlySet<string> = new Set(['failed', 'mic-only', 'call-only']);

const transcribingDecisionOf = ({ view, now }: TranscribingParams): ChipDecision | null => {
  const { meetingKey, phase, pauseCause, callEnd } = view;
  if (phase === 'writing') {
    return null;
  }
  if (phase === 'paused' && pauseCause === 'left') {
    const leftAt = callEnd?.reason === 'left' ? callEnd.warnAt : 0;
    return { key: `left:${meetingKey}:${leftAt}`, canClose: true };
  }
  if (autoStopLineOf({ callEnd, now }) !== null && callEnd !== null) {
    return { key: `cut:${meetingKey}:${callEnd.stopAt}`, canClose: false };
  }
  if (FAULT_PHASES.has(phase)) {
    return { key: `error:${meetingKey}:${phase}`, canClose: true };
  }
  if (endHintLineOf({ callEnd, now }) !== null && callEnd?.hintAt !== undefined) {
    return { key: `ended:${meetingKey}:${callEnd.stopAt}`, canClose: true };
  }
  return null;
};

export const chipDecisionOf = ({ view, now }: Params): ChipDecision | null => {
  if (view.kind === 'transcribing') {
    return transcribingDecisionOf({ view, now });
  }
  if (view.kind === 'model') {
    return { key: 'model', canClose: false };
  }
  if (view.kind === 'notice') {
    return { key: `notice:${view.meetingKey}`, canClose: false };
  }
  if (view.kind === 'saved') {
    return { key: `saved:${view.meetingKey}`, canClose: true };
  }
  if (view.kind === 'offered') {
    return { key: `offered:${view.app}:${view.startedAt}`, canClose: true };
  }
  if (view.kind === 'soon' || view.kind === 'countdown') {
    return { key: `${view.kind}:${view.start}`, canClose: true, isReminder: true };
  }
  if (view.kind === 'check-link') {
    return { key: `check-link:${view.title}`, canClose: true, isReminder: true };
  }
  return null;
};
