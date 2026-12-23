import type { MeetingRecorderSnapshot, MeetingSettingsPane } from '@goodboy/types';
import { callNoticeOf } from '../../meetings/copy/callNoticeOf';
import { modelStatusLineOf } from '../../transcribe/modelStatusLineOf';
import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';
import type { CallEnd } from './callEndOf';
import type { TranscribePhase, TranscribeView } from './callChipTranscribeTypes';
import type { TranscribeIntent } from './callChipTranscribeStore';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';
import { transcribePhaseOf } from './transcribePhaseOf';

type Params = {
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly receivedAt: number;
  readonly model: ModelStatus | null;
  readonly intent: TranscribeIntent;
  readonly providerLabel: string;
  readonly callEnd: CallEnd | null;
  readonly heardAtMs: number;
  readonly canRetryStart: boolean;
};

type ModelParams = {
  readonly model: ModelStatus | null;
};

type PaneParams = {
  readonly snapshot: MeetingRecorderSnapshot;
  readonly phase: TranscribePhase;
};

const paneOf = ({ snapshot, phase }: PaneParams): MeetingSettingsPane | null => {
  if (phase === 'mic-only') {
    return snapshot.notice?.pane ?? 'screenRecording';
  }
  if (phase === 'call-only') {
    return snapshot.notice?.pane ?? 'microphone';
  }
  return null;
};

const modelViewOf = ({ model }: ModelParams): TranscribeView | null => {
  if (model === null || model.state === 'ready') {
    return null;
  }
  if (model.state === 'verifying') {
    return { kind: 'model', percent: null };
  }
  const line = modelStatusLineOf({ status: model, variant: 'settings' });
  if (line === null) {
    return null;
  }
  if (line.action === 'retry') {
    return {
      kind: 'fault',
      title: TRANSCRIBE_CHIP_COPY.failedTitle,
      reason: line.text,
      retry: 'model-retry',
    };
  }
  return { kind: 'model', percent: line.percent };
};

export const transcribeViewOf = ({
  snapshot,
  receivedAt,
  model,
  intent,
  providerLabel,
  callEnd,
  heardAtMs,
  canRetryStart,
}: Params): TranscribeView | null => {
  if (intent.kind === 'fault') {
    const retry = intent.retry === 'transcribe' && !canRetryStart ? null : intent.retry;
    return { kind: 'fault', title: intent.title, reason: intent.reason, retry };
  }
  const meetingKey = snapshot?.meetingKey ?? null;
  const noticeText = callNoticeOf({ providerLabel });
  if (snapshot !== null && meetingKey !== null) {
    if (snapshot.state === 'consenting') {
      return { kind: 'notice', meetingKey, noticeText };
    }
    const phase = transcribePhaseOf({ snapshot });
    if (phase !== null) {
      return {
        kind: 'transcribing',
        meetingKey,
        phase,
        elapsedMs: snapshot.elapsedMs,
        runningSince: snapshot.state === 'recording' ? receivedAt : null,
        callEnd: phase === 'writing' ? null : callEnd,
        pauseCause: snapshot.pauseCause,
        isMicPaused: snapshot.isMicPaused,
        reason: phase === 'failed' ? (snapshot.failure?.message ?? null) : null,
        pane: paneOf({ snapshot, phase }),
        noticeText,
        heardAtMs,
      };
    }
  }
  if (intent.kind === 'saved') {
    return {
      kind: 'saved',
      title: intent.title,
      meetingKey: intent.meetingKey,
      minutes: intent.minutes,
    };
  }
  if (intent.kind === 'model') {
    return modelViewOf({ model });
  }
  return null;
};
