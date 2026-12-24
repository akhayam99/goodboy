import { VOICE_MEMORY_LIMITS } from '@goodboy/core/voice';
import type { VoiceFocusRef } from '@goodboy/types';

type Params = {
  readonly refs: ReadonlyArray<VoiceFocusRef>;
  readonly rows: ReadonlyArray<VoiceFocusRef> | undefined;
};

export const rowsShownOf = ({ refs, rows }: Params): ReadonlyArray<VoiceFocusRef> => {
  const given = rows ?? refs;
  const shown = given.filter(
    (ref, index) => given.findIndex((other) => other.id === ref.id) === index,
  );
  const isOneKind = shown.every((ref) => ref.kind === shown[0]?.kind);
  const least = rows === undefined ? 2 : 1;
  return shown.length >= least && isOneKind ? shown.slice(0, VOICE_MEMORY_LIMITS.rows) : [];
};
