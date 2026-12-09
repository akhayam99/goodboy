import { listMeetingIdsWithFailedCapture } from '@goodboy/db/meetings';
import { tauriDatabase } from '../../../shared/lib/db';

export const readFailedCaptureIds = () => listMeetingIdsWithFailedCapture({ db: tauriDatabase });
