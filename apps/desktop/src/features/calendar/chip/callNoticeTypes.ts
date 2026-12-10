import type { CallMoment, ChipCall } from './callChipTypes';

export type CallNoticePhase = 'soon' | 'countdown' | 'check-link';

export type CallNotice = Readonly<{
  call: ChipCall;
  phase: CallNoticePhase;
}>;

export type CallNoticeInput =
  | Readonly<{ kind: 'alert'; moment: CallMoment; call: ChipCall }>
  | Readonly<{ kind: 'check'; callId: string }>
  | Readonly<{ kind: 'drop'; callId: string }>
  | Readonly<{ kind: 'expire'; now: number }>
  | Readonly<{ kind: 'keep'; calls: ReadonlyArray<ChipCall> }>;
