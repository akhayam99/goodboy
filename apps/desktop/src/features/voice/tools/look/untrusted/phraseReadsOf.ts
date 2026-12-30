import type { HandleTable } from '@goodboy/core/voice';
import type { MeetingId } from '@goodboy/types';
import type { ResolvedValue } from '../../../../commands/resolvedArgs';
import { UNTRUSTED_CAPS } from './untrustedCaps';
import type { UntrustedRead } from './untrustedRead';

type Params = { readonly handles: HandleTable<ResolvedValue> };

export type PhraseReads = {
  readonly results: Map<string, UntrustedRead>;
  readonly reported: Set<MeetingId>;
  readonly withoutReport: Set<MeetingId>;
  readonly threadLabels: Map<string, string>;
  readonly naming: Set<string>;
  readonly looked: Set<string>;
  listed: ReadonlyArray<string>;
  passagesLeft: number;
};

const reads = new WeakMap<HandleTable<ResolvedValue>, PhraseReads>();

export const phraseReadsOf = ({ handles }: Params): PhraseReads => {
  const known = reads.get(handles);
  if (known !== undefined) {
    return known;
  }
  const fresh: PhraseReads = {
    results: new Map(),
    reported: new Set(),
    withoutReport: new Set(),
    threadLabels: new Map(),
    naming: new Set(),
    looked: new Set(),
    listed: [],
    passagesLeft: UNTRUSTED_CAPS.meetingPassages,
  };
  reads.set(handles, fresh);
  return fresh;
};
