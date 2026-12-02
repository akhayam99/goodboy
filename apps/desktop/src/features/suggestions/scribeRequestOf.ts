import type { MountId } from '@goodboy/types';
import { scribeKeyOf } from '../../store/slices/scribe/scribeKeyOf';
import type { ScribeWork } from '../../store/slices/scribe/types';
import type { ScribeRequestState } from './types';

type Params = {
  readonly scribeWork: Readonly<Record<string, ScribeWork>>;
  readonly mountId: MountId;
};

type ScribeRequest = {
  readonly scribe: ScribeRequestState | null;
  readonly scribeError: string | null;
};

const NO_REQUEST: ScribeRequest = { scribe: null, scribeError: null };

const FAILED_FALLBACK = "Scribe couldn't open the pull request.";

export const scribeRequestOf = ({ scribeWork, mountId }: Params): ScribeRequest => {
  const work = scribeWork[scribeKeyOf({ mountId, kind: 'pr' })];
  if (work === undefined) {
    return NO_REQUEST;
  }
  if (work.status === 'failed') {
    return { scribe: 'failed', scribeError: work.error ?? FAILED_FALLBACK };
  }
  if (work.status === 'writing') {
    return { scribe: 'writing', scribeError: work.error };
  }
  if (work.status === 'ready' || work.status === 'creating') {
    return { scribe: work.status, scribeError: null };
  }
  return NO_REQUEST;
};
