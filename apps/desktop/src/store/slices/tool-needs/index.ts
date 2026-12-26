import type { SliceDeps } from '../../slice-types';
import { addToolNeed } from './addToolNeed';
import { declineToolNeed } from './declineToolNeed';
import { dropToolNeedIds } from './dropToolNeedIds';
import { meetToolNeeds } from './meetToolNeeds';
import { openToolNeed } from './openToolNeed';

export const createToolNeedsSlice = ({ set, get }: SliceDeps) => ({
  addToolNeed: addToolNeed({ set }),
  openToolNeed: openToolNeed({ set }),
  dropToolNeedIds: dropToolNeedIds({ set }),
  declineToolNeed: declineToolNeed({ set, get }),
  meetToolNeeds: meetToolNeeds({ set, get }),
});
