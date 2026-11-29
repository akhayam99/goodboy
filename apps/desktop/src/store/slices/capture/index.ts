import type { SliceDeps } from '../../slice-types';
import { addCaptureEntry } from './addCaptureEntry';
import { deleteCapture } from './deleteCapture';
import { editCapture } from './editCapture';
import { fireCapture } from './fireCapture';
import { loadCaptureEntries } from './loadCaptureEntries';
import { markCaptureDone } from './markCaptureDone';
import { snoozeCapture } from './snoozeCapture';

export const createCaptureSlice = ({ set, get }: SliceDeps) => ({
  loadCaptureEntries: loadCaptureEntries({ set, get }),
  addCaptureEntry: addCaptureEntry({ set, get }),
  markCaptureDone: markCaptureDone({ set, get }),
  snoozeCapture: snoozeCapture({ set, get }),
  editCapture: editCapture({ set, get }),
  deleteCapture: deleteCapture({ set, get }),
  fireCapture: fireCapture({ set, get }),
});
