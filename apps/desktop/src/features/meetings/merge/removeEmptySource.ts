import { deleteMeetingIfNoCapture } from '@goodboy/db/meetings';
import type { Meeting } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { callFamilyOf } from './callFamilyOf';

type Params = {
  readonly source: Meeting;
};

export const removeEmptySource = async ({ source }: Params): Promise<boolean> => {
  if (callFamilyOf({ meeting: source }) === null) {
    return false;
  }
  return deleteMeetingIfNoCapture({ db: tauriDatabase, meetingId: source.id });
};
