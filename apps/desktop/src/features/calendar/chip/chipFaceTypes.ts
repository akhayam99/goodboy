import type { ChipAction } from './callChipTypes';

export type RecordClock = Readonly<{
  elapsedMs: number;
  runningSince: number | null;
}>;

export type ChipText =
  | Readonly<{ kind: 'text'; text: string }>
  | Readonly<{ kind: 'start'; start: number }>
  | Readonly<{ kind: 'since'; at: number }>
  | Readonly<{ kind: 'countdown'; lead: string; until: number }>;

export type FaceAction = ChipAction | Readonly<{ kind: 'copy'; text: string }>;

export type FaceButton = Readonly<{
  label: string;
  action: FaceAction;
  isPrimary: boolean;
}>;

export type FaceClose = ChipAction | Readonly<{ kind: 'dismiss' }>;

export type FaceTone = 'info' | 'danger' | 'warning' | 'success';

export type PillMessage = Readonly<{
  text: string;
  sinceMs: number;
}>;

export type PillMic = Readonly<{
  isMuted: boolean;
  isDisabled: boolean;
}>;

export type ChipPill = Readonly<{
  kind: 'pill';
  meetingKey: string;
  dot: 'live' | 'paused' | 'still';
  text: string | null;
  clock: RecordClock | null;
  control: 'pause' | 'resume' | null;
  mic: PillMic | null;
  canStop: boolean;
  message: PillMessage | null;
}>;

export type ChipCard = Readonly<{
  kind: 'card';
  tone: FaceTone;
  title: ChipText;
  line: ChipText;
  lineClock: RecordClock | null;
  isLineWrapped: boolean;
  actions: ReadonlyArray<FaceButton>;
  close: FaceClose | null;
  pill: ChipPill | null;
}>;

export type ChipFace = ChipPill | ChipCard;
