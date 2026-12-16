import type { MeetingRecorderSnapshot, MeetingSettingsPane } from '@goodboy/types';
import { callNoticeOf } from '../../meetings/copy/callNoticeOf';
import { modelStatusLineOf } from '../../transcribe/modelStatusLineOf';
import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';
import type { CallEnd } from './callEndOf';
import type { TranscribeNote, TranscribePhase, TranscribeView } from './callChipTranscribeTypes';
import type { TranscribeIntent } from './callChipTranscribeStore';
import { MIC_CHIP_COPY } from './micChipCopy';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';
import { transcribePhaseOf } from './transcribePhaseOf';

type Params = {
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly receivedAt: number;
  readonly title: string;
  readonly model: ModelStatus | null;
  readonly intent: TranscribeIntent;
  readonly providerLabel: string;
  readonly callEnd: CallEnd | null;
  readonly note: TranscribeNote | null;
  readonly canReturn: boolean;
};

type SnapshotParams = {
  readonly callEnd: CallEnd | null;
  readonly note: TranscribeNote | null;
  readonly canReturn: boolean;
  readonly snapshot: MeetingRecorderSnapshot;
  readonly receivedAt: number;
  readonly title: string;
  readonly meetingKey: string;
  readonly phase: TranscribePhase;
};

type ModelParams = {
  readonly model: ModelStatus | null;
  readonly title: string;
};

type Detail = Readonly<{
  line: string | null;
  pane: MeetingSettingsPane | null;
}>;

type DetailParams = {
  readonly snapshot: MeetingRecorderSnapshot;
  readonly phase: TranscribePhase;
};

const NO_DETAIL: Detail = { line: null, pane: null };

const micLineOf = ({ snapshot, phase }: DetailParams): string | null => {
  if (!snapshot.isMicPaused) {
    return null;
  }
  if (phase === 'mic-only') {
    return MIC_CHIP_COPY.aloneLine;
  }
  if (phase === 'paused') {
    return MIC_CHIP_COPY.offWhilePausedLine;
  }
  if (phase === 'writing' || phase === 'failed') {
    return null;
  }
  return MIC_CHIP_COPY.pausedLine;
};

const transcribeDetailOf = ({ snapshot, phase }: DetailParams): Detail => {
  if (phase === 'waiting') {
    return { line: TRANSCRIBE_CHIP_COPY.waitingLine, pane: null };
  }
  if (phase === 'paused') {
    const line = snapshot.pauseCause === 'left' ? null : TRANSCRIBE_CHIP_COPY.pausedLine;
    return { line, pane: null };
  }
  if (phase === 'writing') {
    return { line: TRANSCRIBE_CHIP_COPY.writingLine, pane: null };
  }
  if (phase === 'mic-only') {
    return {
      line: snapshot.notice?.message ?? TRANSCRIBE_CHIP_COPY.micOnlyLine,
      pane: snapshot.notice?.pane ?? 'screenRecording',
    };
  }
  if (phase === 'call-only') {
    return {
      line: snapshot.notice?.message ?? TRANSCRIBE_CHIP_COPY.callOnlyLine,
      pane: snapshot.notice?.pane ?? 'microphone',
    };
  }
  if (phase === 'failed') {
    return {
      line: snapshot.failure?.message ?? TRANSCRIBE_CHIP_COPY.failedLine,
      pane: snapshot.failure?.pane ?? null,
    };
  }
  return NO_DETAIL;
};

const transcribingOf = ({
  callEnd,
  note,
  canReturn,
  snapshot,
  receivedAt,
  title,
  meetingKey,
  phase,
}: SnapshotParams): TranscribeView => {
  const { line, pane } = transcribeDetailOf({ snapshot, phase });
  return {
    kind: 'transcribing',
    title,
    meetingKey,
    phase,
    elapsedMs: snapshot.elapsedMs,
    runningSince: snapshot.state === 'recording' ? receivedAt : null,
    callEnd: phase === 'writing' ? null : callEnd,
    pauseCause: snapshot.pauseCause,
    isMicPaused: snapshot.isMicPaused,
    micLine: micLineOf({ snapshot, phase }),
    keepGoingUntil: snapshot.keepGoingUntil,
    note,
    canReturn,
    line,
    pane,
  };
};

const modelViewOf = ({ model, title }: ModelParams): TranscribeView | null => {
  if (model === null || model.state === 'ready') {
    return null;
  }
  if (model.state === 'verifying') {
    return {
      kind: 'model',
      title,
      text: TRANSCRIBE_CHIP_COPY.modelChecking,
      percent: null,
      action: null,
      actionLabel: null,
    };
  }
  const line = modelStatusLineOf({ status: model, variant: 'settings' });
  if (line === null) {
    return null;
  }
  return {
    kind: 'model',
    title,
    text: line.text,
    percent: line.percent,
    action: line.action,
    actionLabel: line.actionLabel,
  };
};

export const transcribeViewOf = ({
  snapshot,
  receivedAt,
  title,
  model,
  intent,
  providerLabel,
  callEnd,
  note,
  canReturn,
}: Params): TranscribeView | null => {
  const meetingKey = snapshot?.meetingKey ?? null;
  if (snapshot !== null && meetingKey !== null) {
    if (snapshot.state === 'consenting') {
      return {
        kind: 'notice',
        title,
        meetingKey,
        noticeText: callNoticeOf({ providerLabel }),
      };
    }
    const phase = transcribePhaseOf({ snapshot });
    if (phase !== null) {
      return transcribingOf({
        callEnd,
        note,
        canReturn,
        snapshot,
        receivedAt,
        title,
        meetingKey,
        phase,
      });
    }
  }
  if (intent.kind === 'saved') {
    return {
      kind: 'saved',
      title: intent.title,
      meetingKey: intent.meetingKey,
      minutes: intent.minutes,
      isLeft: intent.isLeft,
    };
  }
  if (intent.kind === 'model') {
    return modelViewOf({ model, title: intent.title });
  }
  return null;
};
