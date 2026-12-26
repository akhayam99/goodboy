import type { SliceDeps } from '../../slice-types';
import { addCaptureEntry } from './addCaptureEntry';
import { deleteCapture } from './deleteCapture';
import { editCapture } from './editCapture';
import { fireCapture } from './fireCapture';
import { loadCaptureEntries } from './loadCaptureEntries';
import { markCaptureDone } from './markCaptureDone';
import { reopenCapture } from './reopenCapture';
import { saveCaptureWords } from './saveCaptureWords';
import { scheduleCapture } from './scheduleCapture';
import { snoozeCapture } from './snoozeCapture';
import { snoozeCaptures } from './snoozeCaptures';
import { stopCaptureRepeat } from './stopCaptureRepeat';

export const createCaptureSlice = ({ set, get }: SliceDeps) => ({
  loadCaptureEntries: loadCaptureEntries({ set, get }),
  addCaptureEntry: addCaptureEntry({ set, get }),
  markCaptureDone: markCaptureDone({ set, get }),
  snoozeCapture: snoozeCapture({ set, get }),
  snoozeCaptures: snoozeCaptures({ set, get }),
  stopCaptureRepeat: stopCaptureRepeat({ set, get }),
  scheduleCapture: scheduleCapture({ set, get }),
  reopenCapture: reopenCapture({ set, get }),
  saveCaptureWords: saveCaptureWords({ set, get }),
  editCapture: editCapture({ set, get }),
  deleteCapture: deleteCapture({ set, get }),
  fireCapture: fireCapture({ set, get }),
});
