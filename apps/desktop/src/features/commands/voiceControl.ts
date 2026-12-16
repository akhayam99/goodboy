import type { ControlKind } from './controlKind';

export type VoiceControl = {
  readonly kind: ControlKind;
  readonly index: number | null;
};
