import type { AnswerTo } from '../../../features/commands/ownWords/askedAbout';
import type { VoiceContext } from '@goodboy/core/voice';
import type {
  VoiceFocusRef,
  VoiceHistorySource,
  VoiceTurnOrigin,
  WorkspaceId,
} from '@goodboy/types';
import type { PlanInputStep } from '../../../features/commands/plan';
import type { VoiceControl } from '../../../features/commands/voiceControl';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import type { ConsentChange } from '../../../features/voice/privateReads/consentAfter';
import type { ReplyVoice } from '../../../features/voice/reply/replyTypes';
import type { VoiceTurnInput } from '../../../features/voice/thread/voiceTurnInput';

export type { GetFn, SetFn } from '../../slice-types';
import type { VoiceLanguageChoice, VoiceListenNote, VoiceMic, VoiceSpoken } from './state';

export type StartPlanParams = {
  readonly planId?: string;
  readonly utterance: string;
  readonly language?: string | null;
  readonly source?: VoiceHistorySource;
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly ports: VoicePorts;
  readonly focus?: ReadonlyArray<VoiceFocusRef>;
  readonly workspaceId?: WorkspaceId | null;
  readonly origin?: VoiceTurnOrigin;
  readonly isOpenMic?: boolean;
};

export type SubmitUtteranceParams = {
  readonly text: string;
  readonly language: string | null;
  readonly source: VoiceHistorySource;
  readonly isPicked?: boolean;
  readonly isOpenMic?: boolean;
  readonly isOverReply?: boolean;
  readonly isLate?: boolean;
  readonly joinsHeardId?: string;
  readonly ports: VoicePorts;
};

export type CoordinateParams = {
  readonly text: string;
  readonly language: string | null;
  readonly ports: VoicePorts;
  readonly context?: VoiceContext;
  readonly answerTo?: AnswerTo;
};

export type LoopParams = CoordinateParams & {
  readonly wholeText?: string;
  readonly heardId: string;
  readonly source: VoiceHistorySource;
  readonly focus: ReadonlyArray<VoiceFocusRef>;
  readonly workspaceId: WorkspaceId | null;
  readonly isMemoryTainted: boolean;
  readonly isOpenMic: boolean;
};

export type VoiceThreadTargetParams = {
  readonly workspaceId: WorkspaceId;
};

export type LoadVoiceThreadParams = VoiceThreadTargetParams & {
  readonly isFresh?: boolean;
};

export type RecordVoiceTurnParams = VoiceThreadTargetParams & {
  readonly threadId: string;
  readonly turn: VoiceTurnInput;
};

export type NoteVoicePickParams = VoiceThreadTargetParams & {
  readonly turnId: string;
  readonly picked: string;
};

export type LoadVoiceTurnsParams = {
  readonly workspaceId: WorkspaceId | null;
};

export type ClearVoiceTurnsParams = {
  readonly workspaceId: WorkspaceId;
};

export type SubmitVerdict = 'planned' | 'notUnderstood' | 'empty' | 'unloaded';

export type HistoryEntryActionParams = {
  readonly entryId: string;
  readonly ports: VoicePorts;
};

export type SetVoiceMicParams = {
  readonly mic: VoiceMic;
};

export type SetVoiceLevelParams = {
  readonly level: number;
};

export type SetVoiceLanguageParams = {
  readonly choice: VoiceLanguageChoice;
};

export type NoteVoiceLanguageParams = {
  readonly language: string;
  readonly settled: string | null;
};

export type HearPartialParams = {
  readonly captureId: string;
  readonly committed: string;
  readonly pendingWords: string;
  readonly language: string;
};

export type DictateStartParams = {
  readonly fieldId: string;
  readonly name: string;
};

export type DictatePartialParams = {
  readonly captureId: string;
  readonly said: string;
  readonly pendingWords: string;
};

export type ListenParams = {
  readonly captureId: string | null;
  readonly startedAtMs?: number;
};

export type SetVoiceDraftParams = {
  readonly text: string;
};

export type MarkUnloadedParams = {
  readonly heardId: string;
  readonly said: string;
  readonly language: string | null;
};

export type HeardTargetParams = {
  readonly heardId: string;
};

export type HearFailedParams = {
  readonly error: string | null;
};

export type StepTargetParams = {
  readonly planId: string;
  readonly stepIndex: number;
};

export type PickCandidateParams = StepTargetParams & {
  readonly candidateIndex: number;
};

export type CancelPlanParams = {
  readonly planId: string;
  readonly reason?: string;
};

export type UndoHistoryEntryParams = HistoryEntryActionParams & {
  readonly stepIndex?: number;
};

export type RunControlParams = {
  readonly control: VoiceControl;
  readonly said: string;
  readonly spoken?: string;
  readonly isOpenMic?: boolean;
  readonly isOverReply?: boolean;
  readonly isLate?: boolean;
  readonly ports: VoicePorts;
};

export type ChangePrivateReadParams = {
  readonly settingKey: string;
  readonly change: ConsentChange;
};

export type AnswerAfterConsentParams = {
  readonly turnId: string;
  readonly ports: VoicePorts;
};

export type RunNearestParams = {
  readonly heardId: string;
  readonly commandId: string;
  readonly ports: VoicePorts;
};

export type PickTurnChoiceParams = {
  readonly turnId: string;
  readonly optionIndex: number;
  readonly source?: VoiceHistorySource;
  readonly ports: VoicePorts;
};

export type ControlVerdict = 'ran' | 'none' | 'loose' | 'expired';

export type ListenBeginParams = {
  readonly token: string;
  readonly windowLabel: string;
};

export type ListenOpenParams = {
  readonly token: string;
  readonly listenId: string;
};

export type ListenShowParams = {
  readonly listenId: string;
  readonly state: 'listening' | 'paused';
};

export type ListenAwayParams = {
  readonly token: string;
  readonly isAway: boolean;
};

export type SetReplyVoiceParams = {
  readonly isOn: boolean;
};

export type NoteReplyVoiceParams = {
  readonly voice: ReplyVoice;
};

export type CardDismissParams = {
  readonly key: string;
};

export type ListenTellParams = {
  readonly note: VoiceListenNote | null;
};

export type ListenEndParams = {
  readonly note: VoiceListenNote | null;
};

export type SpokenHearParams = {
  readonly spoken: VoiceSpoken;
};

export type SpokenTargetParams = {
  readonly id: string;
};
